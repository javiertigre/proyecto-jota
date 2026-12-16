import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';

const formVacio = { nombre: '', descripcion: '' };
// Cada cuánto avanza automáticamente el carrusel (ms)
const AUTO_AVANCE_MS = 5000;
// Celular de Capricornio Detalles para consultas de productos.
const CELULAR_CONSULTAS = '77703484';

const mensajeConsultaProducto = (p) => {
  const nombre = String(p?.nombre || 'este producto').trim();
  return `Hola 👋, vi el producto *${nombre}* en el catálogo de Capricornio Detalles.\n\n¿Está disponible?`;
};

function nombreDesdeArchivo(file) {
  return String(file && file.name ? file.name : 'archivo');
}

export default function Productos({ esAdmin = false, avisar, modoPublico = false }) {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(formVacio);
  const [mediaExistente, setMediaExistente] = useState([]);
  const [archivosNuevos, setArchivosNuevos] = useState([]);
  const [guardando, setGuardando] = useState(false);
  const [carruseles, setCarruseles] = useState({});
  const [medidas, setMedidas] = useState({});
  const [consultandoId, setConsultandoId] = useState(null);
  const [visor, setVisor] = useState(null);

  const abrirVisor = (p, url) => {
    const imagenes = (Array.isArray(p.media) ? p.media : [])
      .filter((m) => m && m.tipo !== 'video' && m.url)
      .map((m) => ({ url: m.url, id: m.id || m.url }));
    if (!imagenes.length) return;
    const indice = Math.max(0, imagenes.findIndex((m) => m.url === url));
    setVisor({ nombre: p.nombre || 'Producto', imagenes, indice });
  };

  const moverVisor = (delta) => {
    setVisor((v) => {
      if (!v || v.imagenes.length <= 1) return v;
      const total = v.imagenes.length;
      return { ...v, indice: (v.indice + delta + total) % total };
    });
  };

  useEffect(() => {
    if (!visor) return undefined;
    const alTeclear = (e) => {
      if (e.key === 'Escape') setVisor(null);
      if (e.key === 'ArrowLeft') moverVisor(-1);
      if (e.key === 'ArrowRight') moverVisor(1);
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [visor]);

  const registrarMedida = (id, img) => {
    if (!id || !img) return;
    const w = img.naturalWidth || 0;
    const h = img.naturalHeight || 0;
    if (!w || !h) return;
    setMedidas((prev) => {
      const actual = prev[id];
      if (actual && actual.w === w && actual.h === h) return prev;
      return { ...prev, [id]: { w, h } };
    });
  };

  const cargar = async () => {
    try {
      setCargando(true);
      const r = await api.get('/api/catalogo');
      setProductos(r.productos || []);
    } catch (err) {
      avisar('error', err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  // Avance automático del carrusel para cada producto con más de una foto/video
  useEffect(() => {
    if (!productos.length) return undefined;
    const id = setInterval(() => {
      setCarruseles((prev) => {
        const siguiente = { ...prev };
        let cambio = false;
        productos.forEach((p) => {
          const media = Array.isArray(p.media) ? p.media : [];
          const total = media.length;
          if (total <= 1) return;
          const indiceActual = Math.min(prev[p.id] || 0, total - 1);
          const actual = media[indiceActual];
          // Si el elemento visible es un video, se espera a que termine (onEnded)
          if (actual && actual.tipo === 'video') return;
          siguiente[p.id] = (indiceActual + 1) % total;
          cambio = true;
        });
        return cambio ? siguiente : prev;
      });
    }, AUTO_AVANCE_MS);
    return () => clearInterval(id);
  }, [productos]);

  const abrirNuevo = () => {
    setEditId(null);
    setForm(formVacio);
    setMediaExistente([]);
    setArchivosNuevos([]);
    setModalAbierto(true);
  };

  const abrirEditar = (p) => {
    setEditId(p.id);
    setForm({ nombre: p.nombre || '', descripcion: p.descripcion || '' });
    setMediaExistente(Array.isArray(p.media) ? p.media : []);
    setArchivosNuevos([]);
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    if (guardando) return;
    setModalAbierto(false);
    setEditId(null);
    setForm(formVacio);
    setMediaExistente([]);
    setArchivosNuevos([]);
  };

  const cambiar = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const agregarArchivos = (e) => {
    const lista = Array.from(e.target.files || []);
    if (!lista.length) return;
    const validos = lista.filter((f) => {
      const t = String(f.type || '');
      if (t.startsWith('image/') || t.startsWith('video/')) return true;
      avisar('error', `"${f.name}" no es una imagen ni un video.`);
      return false;
    });
    setArchivosNuevos((prev) => [...prev, ...validos]);
    e.target.value = '';
  };

  const quitarArchivoNuevo = (i) => {
    setArchivosNuevos((prev) => prev.filter((_, idx) => idx !== i));
  };

  const quitarMediaExistente = (id) => {
    setMediaExistente((prev) => prev.filter((m) => String(m.id) !== String(id)));
  };

  const guardar = async (e, seguir = false) => {
    if (e && typeof e.preventDefault === 'function') e.preventDefault();
    if (!form.nombre.trim()) {
      avisar('error', 'Escribe el nombre del producto.');
      return;
    }
    if (!editId && archivosNuevos.length === 0) {
      avisar('error', 'Sube al menos una imagen o video.');
      return;
    }
    if (editId && mediaExistente.length === 0 && archivosNuevos.length === 0) {
      avisar('error', 'El producto debe tener al menos una imagen o video.');
      return;
    }
    try {
      setGuardando(true);
      const fd = new FormData();
      fd.append('nombre', form.nombre.trim());
      fd.append('descripcion', form.descripcion.trim());
      if (editId) {
        fd.append('mantener', JSON.stringify(mediaExistente.map((m) => m.id)));
      }
      archivosNuevos.forEach((f) => fd.append('media', f));

      if (editId) {
        await api.putForm('/api/catalogo/' + editId, fd);
        avisar('exito', 'Producto actualizado correctamente.');
      } else {
        await api.postForm('/api/catalogo', fd);
        avisar('exito', 'Producto agregado al catálogo.');
      }
      setForm(formVacio);
      setEditId(null);
      setMediaExistente([]);
      setArchivosNuevos([]);
      if (seguir && !editId) {
        // Mantiene la ventana abierta para registrar otro producto de inmediato.
        await cargar();
        avisar('exito', 'Producto agregado. Puedes subir otro.');
      } else {
        setModalAbierto(false);
        await cargar();
      }
    } catch (err) {
      avisar('error', err.message);
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (p) => {
    if (!window.confirm(`¿Eliminar el producto "${p.nombre}" del catálogo?`)) return;
    try {
      await api.del('/api/catalogo/' + p.id);
      avisar('exito', 'Producto eliminado.');
      await cargar();
    } catch (err) {
      avisar('error', err.message);
    }
  };

  // Copia el link del catálogo público para compartirlo (no requiere iniciar sesión).
  const copiarLinkPublico = async () => {
    const base = window.location.origin + window.location.pathname;
    const url = base + '?catalogo=1';
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error('sin portapapeles');
      await navigator.clipboard.writeText(url);
      avisar('exito', 'Link del catálogo copiado: ' + url);
    } catch {
      window.prompt('Copia el link del catálogo para compartirlo:', url);
    }
  };

  const moverCarrusel = (productoId, total, delta) => {
    if (total <= 1) return;
    setCarruseles((prev) => {
      const actual = prev[productoId] || 0;
      return { ...prev, [productoId]: (actual + delta + total) % total };
    });
  };

  const irCarrusel = (productoId, indice) => {
    setCarruseles((prev) => ({ ...prev, [productoId]: indice }));
  };

  const totalArchivos = useMemo(
    () => mediaExistente.length + archivosNuevos.length,
    [mediaExistente, archivosNuevos]
  );

  // Envía una consulta por WhatsApp con la foto del producto.
  // En móvil comparte la imagen + texto; en escritorio descarga la foto y abre el chat.
  const consultarProducto = async (p) => {
    const media = Array.isArray(p.media) ? p.media : [];
    const idx = media.length > 0 ? Math.min(carruseles[p.id] || 0, media.length - 1) : 0;
    const actual = media[idx];
    const foto = (actual && actual.tipo !== 'video')
      ? actual
      : media.find((m) => m.tipo !== 'video') || null;
    const texto = mensajeConsultaProducto(p);
    const urlWhatsApp = 'https://wa.me/591' + CELULAR_CONSULTAS + '?text=' + encodeURIComponent(texto);

    setConsultandoId(p.id);
    try {
      let archivo = null;
      if (foto && foto.url) {
        try {
          const resp = await fetch(foto.url);
          if (resp.ok) {
            const blob = await resp.blob();
            const tipo = blob.type || 'image/jpeg';
            const ext = (tipo.split('/')[1] || 'jpg').replace('jpeg', 'jpg');
            archivo = new File([blob], 'producto-' + p.id + '.' + ext, { type: tipo });
          }
        } catch {
          archivo = null;
        }
      }

      // Móviles: compartir imagen + mensaje directamente en el menú del sistema.
      if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try {
          await navigator.share({
            files: [archivo],
            text: texto,
            title: 'Consulta: ' + (p.nombre || 'Producto')
          });
          avisar('exito', 'Elige WhatsApp para enviar la foto y la consulta.');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          // Si falla el compartir, se continúa con el enlace de WhatsApp.
        }
      }

      // Escritorio: descargar la foto para adjuntarla manualmente en WhatsApp.
      if (archivo) {
        const url = URL.createObjectURL(archivo);
        const enlace = document.createElement('a');
        enlace.href = url;
        enlace.download = archivo.name;
        enlace.style.display = 'none';
        document.body.appendChild(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(url), 3000);
      }

      const ventana = window.open(urlWhatsApp, '_blank');
      if (!ventana) {
        avisar('error', 'Permite las ventanas emergentes para abrir WhatsApp.');
        return;
      }
      avisar(
        'exito',
        archivo
          ? 'Foto descargada. Adjúntala en WhatsApp y envía la consulta.'
          : 'Se abrió WhatsApp con la consulta lista para enviar.'
      );
    } finally {
      setConsultandoId(null);
    }
  };

  return (
    <>
      {modoPublico ? (
        <section className="catalogo-hero">
          <div className="catalogo-hero-brillo catalogo-hero-brillo-a" />
          <div className="catalogo-hero-brillo catalogo-hero-brillo-b" />
          <div className="catalogo-hero-logo">
            <img src="/JC.jpeg" alt="Capricornio Detalles · Jota Capri" />
          </div>
          <div className="catalogo-hero-txt">
            <span className="catalogo-etiqueta">✨ Capricornio Detalles</span>
            <h1>Solicita tu producto al <em>77703484</em></h1>
            <p className="catalogo-tagline">Tu tienda virtual Capri-Jota</p>
            <p>Moda, accesorios y detalles que enamoran. Consulta disponibilidad por WhatsApp.</p>
            {esAdmin && (
              <span className="catalogo-admin-badge">👑 Sesión de administrador</span>
            )}
          </div>
          {esAdmin && (
            <div className="catalogo-hero-acciones">
              <button type="button" className="catalogo-btn-nuevo" onClick={abrirNuevo}>
                ＋ Subir producto
              </button>
              <button type="button" className="catalogo-btn-link" onClick={copiarLinkPublico}>
                🔗 Copiar link
              </button>
            </div>
          )}
        </section>
      ) : (
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 style={{ marginBottom: 4 }}>🛍️ Productos</h2>
              <p className="hint" style={{ margin: 0 }}>
                Muestra tus productos con fotos y videos. Si un producto tiene varias imágenes o videos, se muestran como carrusel.
              </p>
            </div>
            {esAdmin && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn-secundario" onClick={copiarLinkPublico} style={{ whiteSpace: 'nowrap' }}>
                  🔗 Copiar link del catálogo
                </button>
                <button type="button" className="btn-primary" onClick={abrirNuevo} style={{ whiteSpace: 'nowrap' }}>
                  ＋ Nuevo Producto
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {modoPublico && (
        <div className="catalogo-barra">
          <div>
            <strong className="catalogo-barra-titulo">🛍️ Nuestros productos</strong>
            <span className="catalogo-barra-sub">
              {productos.length > 0 ? `${productos.length} producto${productos.length === 1 ? '' : 's'} disponible${productos.length === 1 ? '' : 's'}` : 'Muy pronto nuevos detalles'}
            </span>
          </div>
          {esAdmin && (
            <button type="button" className="catalogo-btn-nuevo catalogo-btn-nuevo-sm" onClick={abrirNuevo}>
              ＋ Agregar producto
            </button>
          )}
        </div>
      )}

      {cargando ? (
        <div className="card"><p className="empty">Cargando productos...</p></div>
      ) : productos.length === 0 ? (
        <div className="card">
          <p className="empty">
            Aún no hay productos en el catálogo.
            {esAdmin ? ' Usa “Nuevo Producto” para agregar el primero.' : ''}
          </p>
        </div>
      ) : (
        <div className="catalogo-grid">
          {productos.map((p) => {
            const media = Array.isArray(p.media) ? p.media : [];
            const total = media.length;
            const idx = total > 0 ? Math.min(carruseles[p.id] || 0, total - 1) : 0;
            const actual = media[idx];
            const medida = actual ? medidas[actual.id] : null;
            const esRetrato = !!(medida && medida.h > medida.w);
            // Proporción del cuadro: si la foto es vertical, se gira y el cuadro se ajusta
            // para que la imagen entre completa, horizontal y sin espacios.
            const proporcion = medida
              ? (esRetrato ? `${medida.h} / ${medida.w}` : `${medida.w} / ${medida.h}`)
              : '16 / 9';

            return (
              <article key={p.id} className="catalogo-card">
                <div
                  className={'catalogo-media' + (actual && actual.tipo !== 'video' ? ' catalogo-media-clicable' : '')}
                  style={{ aspectRatio: proporcion }}
                  onClick={actual && actual.tipo !== 'video' ? () => abrirVisor(p, actual.url) : undefined}
                  title={actual && actual.tipo !== 'video' ? 'Clic para ver la foto completa' : undefined}
                >
                  {actual ? (
                    actual.tipo === 'video' ? (
                      <video
                        key={actual.id}
                        src={actual.url}
                        controls
                        playsInline
                        autoPlay
                        muted
                        onEnded={() => moverCarrusel(p.id, total, 1)}
                        className="catalogo-media-el"
                      />
                    ) : (
                      <img
                        key={actual.id}
                        src={actual.url}
                        alt={p.nombre}
                        onLoad={(e) => registrarMedida(actual.id, e.currentTarget)}
                        className="catalogo-media-el catalogo-media-zoom"
                        loading="lazy"
                        style={esRetrato && medida ? {
                          position: 'absolute',
                          top: '50%',
                          left: '50%',
                          width: `${(medida.w / medida.h) * 100}%`,
                          height: `${(medida.h / medida.w) * 100}%`,
                          transform: 'translate(-50%, -50%) rotate(90deg)'
                        } : undefined}
                      />
                    )
                  ) : (
                    <div className="catalogo-sin-imagen">Sin imágenes</div>
                  )}

                  {total > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); moverCarrusel(p.id, total, -1); }}
                        aria-label="Anterior"
                        className="catalogo-nav catalogo-nav-prev"
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); moverCarrusel(p.id, total, 1); }}
                        aria-label="Siguiente"
                        className="catalogo-nav catalogo-nav-next"
                      >
                        ›
                      </button>
                      <div className="catalogo-contador">{idx + 1}/{total}</div>
                    </>
                  )}
                </div>

                {total > 1 && (
                  <div className="catalogo-puntos">
                    {media.map((mt, i) => (
                      <button
                        key={mt.id || i}
                        type="button"
                        onClick={() => irCarrusel(p.id, i)}
                        aria-label={`Ver ${i + 1}`}
                        className={'catalogo-punto' + (i === idx ? ' activo' : '')}
                      />
                    ))}
                  </div>
                )}

                <div className="catalogo-info">
                  <h3>{p.nombre || 'Producto'}</h3>
                  {p.descripcion ? (
                    <p className="catalogo-desc">{p.descripcion}</p>
                  ) : (
                    <p className="catalogo-desc vacia">Sin descripción.</p>
                  )}

                  <div className="catalogo-card-acciones">
                    <button
                      type="button"
                      className="btn-whatsapp-producto"
                      onClick={() => consultarProducto(p)}
                      disabled={consultandoId === p.id}
                      title="Enviar la foto del producto por WhatsApp y preguntar si está disponible"
                    >
                      {consultandoId === p.id ? '⏳ Preparando...' : '📲 Preguntar si está disponible'}
                    </button>
                    {esAdmin && (
                      <div className="catalogo-admin-acciones">
                        <button type="button" className="btn-edit" onClick={() => abrirEditar(p)}>Editar</button>
                        <button type="button" className="btn-del" onClick={() => eliminar(p)}>Eliminar</button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {modoPublico && esAdmin && (
        <button type="button" className="catalogo-fab" onClick={abrirNuevo} aria-label="Subir producto">
          ＋
        </button>
      )}

      {visor && (
        <div className="catalogo-visor" onClick={() => setVisor(null)} role="dialog" aria-modal="true" aria-label={'Foto de ' + visor.nombre}>
          <button
            type="button"
            className="catalogo-visor-cerrar"
            onClick={(e) => { e.stopPropagation(); setVisor(null); }}
            aria-label="Cerrar"
          >
            ✕
          </button>
          <div className="catalogo-visor-contenido" onClick={(e) => e.stopPropagation()}>
            <img
              src={visor.imagenes[visor.indice].url}
              alt={visor.nombre}
              className="catalogo-visor-img"
            />
            <div className="catalogo-visor-pie">
              <strong>{visor.nombre}</strong>
              {visor.imagenes.length > 1 && (
                <span>{visor.indice + 1} / {visor.imagenes.length}</span>
              )}
            </div>
            {visor.imagenes.length > 1 && (
              <>
                <button type="button" className="catalogo-visor-nav prev" onClick={() => moverVisor(-1)} aria-label="Anterior">‹</button>
                <button type="button" className="catalogo-visor-nav next" onClick={() => moverVisor(1)} aria-label="Siguiente">›</button>
              </>
            )}
          </div>
        </div>
      )}

      {modalAbierto && (
        <div className="modal-fondo" onClick={cerrarModal}>
          <div className="modal-entrega catalogo-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-entrega-cabecera">
              <div>
                <h2>{editId ? '✏️ Editar Producto' : '＋ Nuevo Producto'}</h2>
                <p className="sub">Agrega el nombre, una descripción y las fotos o videos del producto.</p>
              </div>
              <button type="button" className="modal-entrega-cerrar" onClick={cerrarModal} title="Cerrar ventana">✕</button>
            </div>

            <div className="modal-entrega-cuerpo">
              <form onSubmit={guardar}>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 4, display: 'block' }}>
                    Nombre del producto *
                  </label>
                  <input
                    name="nombre"
                    value={form.nombre}
                    onChange={cambiar}
                    placeholder="Ej: Vestido floral"
                    required
                    autoFocus
                  />
                </div>

                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 4, display: 'block' }}>
                    Descripción
                  </label>
                  <textarea
                    name="descripcion"
                    value={form.descripcion}
                    onChange={cambiar}
                    rows={3}
                    placeholder="Describe el producto, tallas, colores, precio, etc."
                    style={{ width: '100%', boxSizing: 'border-box', resize: 'vertical', fontFamily: 'inherit' }}
                  />
                </div>

                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 4, display: 'block' }}>
                    Fotos o videos *
                  </label>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    onChange={agregarArchivos}
                    className="catalogo-input-file"
                  />
                  <small className="hint" style={{ display: 'block', marginTop: 4 }}>
                    Puedes seleccionar varias imágenes y videos. Si agregas más de uno, se mostrarán como carrusel.
                  </small>
                </div>

                {totalArchivos > 0 && (
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#475569', marginBottom: 6 }}>
                      Archivos ({totalArchivos})
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {mediaExistente.map((m) => (
                        <div key={m.id} style={{ position: 'relative', width: 84, height: 84, borderRadius: 8, overflow: 'hidden', border: '1px solid #cbd5e1', background: '#0f172a' }}>
                          {m.tipo === 'video' ? (
                            <video src={m.url} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <img src={m.url} alt={m.nombre || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          )}
                          <button
                            type="button"
                            onClick={() => quitarMediaExistente(m.id)}
                            title="Quitar"
                            style={{
                              position: 'absolute', top: 2, right: 2, width: 20, height: 20, borderRadius: '50%',
                              border: 'none', background: 'rgba(220,38,38,0.92)', color: '#fff', cursor: 'pointer',
                              fontSize: 12, lineHeight: 1, padding: 0, minHeight: 0
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                      {archivosNuevos.map((f, i) => (
                        <div key={`nuevo-${i}`} style={{ position: 'relative', width: 84, height: 84, borderRadius: 8, overflow: 'hidden', border: '2px dashed #93c5fd', background: '#eff6ff', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4 }}>
                          <span style={{ fontSize: 10, color: '#1e40af', textAlign: 'center', wordBreak: 'break-word' }}>
                            {nombreDesdeArchivo(f)}
                          </span>
                          <button
                            type="button"
                            onClick={() => quitarArchivoNuevo(i)}
                            title="Quitar"
                            style={{
                              position: 'absolute', top: 2, right: 2, width: 20, height: 20, borderRadius: '50%',
                              border: 'none', background: 'rgba(220,38,38,0.92)', color: '#fff', cursor: 'pointer',
                              fontSize: 12, lineHeight: 1, padding: 0, minHeight: 0
                            }}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="catalogo-modal-acciones">
                  <button type="button" className="btn-secundario" onClick={cerrarModal} disabled={guardando}>
                    ✕ Cancelar
                  </button>
                  {!editId && (
                    <button
                      type="button"
                      className="catalogo-btn-otro"
                      onClick={(e) => guardar(e, true)}
                      disabled={guardando}
                    >
                      {guardando ? 'Guardando...' : '💾 Guardar y subir otro'}
                    </button>
                  )}
                  <button type="submit" className="btn-primary catalogo-btn-guardar" disabled={guardando}>
                    {guardando ? 'Guardando...' : '💾 Guardar Producto'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
