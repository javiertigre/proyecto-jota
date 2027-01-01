import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';

const formVacio = { codigo: '', nombre: '', descripcion: '' };
// Cada cuánto avanza automáticamente el carrusel (ms)
const AUTO_AVANCE_MS = 5000;
// Celular de Capricornio Detalles para consultas de productos.
const CELULAR_CONSULTAS = '77703484';

const mensajeConsultaProducto = (p) => {
  const nombre = String(p?.nombre || 'este producto').trim();
  const codigo = String(p?.codigo || '').trim();
  const referencia = codigo ? `*${nombre}* (Código: *${codigo}*)` : `*${nombre}*`;
  return `Hola 👋, vi el producto ${referencia} en el catálogo de Capricornio Detalles.\n\n¿Está disponible?`;
};

function nombreDesdeArchivo(file) {
  return String(file && file.name ? file.name : 'archivo');
}

// ----- Registro de visitas al catálogo (sin datos personales) -----
const VISITANTE_KEY = 'catalogo_visitante_id';
const VISITA_SESION_KEY = 'catalogo_visita_registrada';
let visitaRegistradaEnMemoria = false;

function obtenerVisitanteId() {
  try {
    let id = localStorage.getItem(VISITANTE_KEY);
    if (!id) {
      id = (globalThis.crypto && globalThis.crypto.randomUUID)
        ? globalThis.crypto.randomUUID()
        : 'v-' + Date.now() + '-' + Math.random().toString(36).slice(2);
      localStorage.setItem(VISITANTE_KEY, id);
    }
    return id;
  } catch {
    return 'v-' + Date.now() + '-' + Math.random().toString(36).slice(2);
  }
}

function fechaLocalISO(valor) {
  const d = valor ? new Date(valor) : new Date();
  if (isNaN(d.getTime())) return '';
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function formatearFechaHora(valor) {
  const d = new Date(valor);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('es-BO', { dateStyle: 'short', timeStyle: 'short' });
}

function mesLocal(valor) {
  return fechaLocalISO(valor).slice(0, 7);
}

function etiquetaMes(mes) {
  if (!/^\d{4}-\d{2}$/.test(String(mes || ''))) return String(mes || '');
  const [anio, numero] = mes.split('-').map(Number);
  const nombres = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
    'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  return (nombres[numero - 1] || '') + ' ' + anio;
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
  const [visitas, setVisitas] = useState([]);
  const [cargandoVisitas, setCargandoVisitas] = useState(false);
  const [errorVisitas, setErrorVisitas] = useState(null);
  const [mesSeleccionado, setMesSeleccionado] = useState(() => mesLocal());
  // Evita que se acumulen recargas silenciosas si la red está lenta.
  const recargaEnCurso = useRef(false);
  // Punto de inicio del gesto táctil en el visor (para deslizar entre fotos).
  const visorSwipe = useRef(null);

  const abrirVisor = (p, url) => {
    const imagenes = (Array.isArray(p.media) ? p.media : [])
      .filter((m) => m && m.tipo !== 'video' && m.url)
      .map((m) => ({ url: m.url, id: m.id || m.url }));
    if (!imagenes.length) return;
    const indice = Math.max(0, imagenes.findIndex((m) => m.url === url));
    setVisor({ nombre: p.nombre || 'Producto', codigo: p.codigo || '', imagenes, indice });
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

  const cargar = async (silencioso = false) => {
    if (silencioso && recargaEnCurso.current) return;
    recargaEnCurso.current = true;
    try {
      if (!silencioso) setCargando(true);
      const r = await api.get('/api/catalogo');
      setProductos(r.productos || []);
    } catch (err) {
      if (!silencioso) avisar('error', err.message);
    } finally {
      recargaEnCurso.current = false;
      if (!silencioso) setCargando(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  // Registra una visita cada vez que alguien abre el catálogo público
  // (una sola vez por pestaña/sesión; no guarda datos personales).
  useEffect(() => {
    if (!modoPublico || visitaRegistradaEnMemoria) return;
    try {
      if (sessionStorage.getItem(VISITA_SESION_KEY)) {
        visitaRegistradaEnMemoria = true;
        return;
      }
    } catch { /* sin sessionStorage: se registra igual */ }
    visitaRegistradaEnMemoria = true;
    api.post('/api/visitas', { visitante_id: obtenerVisitanteId() })
      .then(() => {
        try { sessionStorage.setItem(VISITA_SESION_KEY, '1'); } catch { /* sigue */ }
      })
      .catch(() => {
        // Si falla (red/tabla), se permite reintentar en la próxima carga.
        visitaRegistradaEnMemoria = false;
      });
  }, [modoPublico]);

  const cargarVisitas = async () => {
    try {
      setCargandoVisitas(true);
      const r = await api.get('/api/visitas');
      setVisitas(Array.isArray(r.visitas) ? r.visitas : []);
      setErrorVisitas(null);
    } catch (err) {
      setErrorVisitas((err && err.message) || 'No se pudieron cargar las visitas.');
    } finally {
      setCargandoVisitas(false);
    }
  };

  useEffect(() => {
    if (!esAdmin) return;
    cargarVisitas();
  }, [esAdmin]);

  const mesesDisponibles = useMemo(() => {
    const set = new Set([mesLocal()]);
    visitas.forEach((v) => {
      const m = mesLocal(v && v.created_at);
      if (m) set.add(m);
    });
    return Array.from(set).sort().reverse();
  }, [visitas]);

  const visitasDelMes = useMemo(
    () => visitas.filter((v) => mesLocal(v && v.created_at) === mesSeleccionado),
    [visitas, mesSeleccionado]
  );

  const resumenVisitas = useMemo(() => {
    const hoy = fechaLocalISO();
    const personas = new Set();
    let visitasHoy = 0;
    visitas.forEach((v) => {
      if (!v) return;
      if (fechaLocalISO(v.created_at) === hoy) visitasHoy += 1;
    });
    visitasDelMes.forEach((v) => {
      if (v && v.visitante_id) personas.add(String(v.visitante_id));
    });
    return { total: visitasDelMes.length, personas: personas.size, hoy: visitasHoy };
  }, [visitas, visitasDelMes]);

  // Recarga silenciosa: mantiene el catálogo público al día con los cambios
  // hechos desde otros celulares o computadoras, sin mostrar "Cargando...".
  useEffect(() => {
    if (!modoPublico) return undefined;
    const alVolver = () => {
      if (document.visibilityState === 'visible') cargar(true);
    };
    const id = setInterval(alVolver, 15000);
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [modoPublico]);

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
    setForm({ codigo: p.codigo || '', nombre: p.nombre || '', descripcion: p.descripcion || '' });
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
    if (!form.codigo.trim()) {
      avisar('error', 'Escribe el código del producto.');
      return;
    }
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
      fd.append('codigo', form.codigo.trim());
      fd.append('nombre', form.nombre.trim());
      fd.append('descripcion', form.descripcion.trim());
      if (editId) {
        fd.append('mantener', JSON.stringify(mediaExistente.map((m) => m.id)));
      }
      archivosNuevos.forEach((f) => fd.append('media', f));

      const esEdicion = !!editId;
      let resultado;
      if (esEdicion) {
        resultado = await api.putForm('/api/catalogo/' + editId, fd);
        avisar('exito', 'Producto actualizado correctamente.');
      } else {
        resultado = await api.postForm('/api/catalogo', fd);
        avisar('exito', 'Producto agregado al catálogo.');
      }
      // Muestra el producto de inmediato sin esperar a que se vuelva a leer el catálogo.
      const guardado = resultado && resultado.producto;
      if (guardado) {
        setProductos((prev) => esEdicion
          ? prev.map((p) => (String(p.id) === String(guardado.id) ? guardado : p))
          : [guardado, ...prev]);
      }
      setForm(formVacio);
      setEditId(null);
      setMediaExistente([]);
      setArchivosNuevos([]);
      if (seguir && !esEdicion) {
        // Mantiene la ventana abierta para registrar otro producto de inmediato.
        avisar('exito', 'Producto agregado. Puedes subir otro.');
      } else {
        setModalAbierto(false);
      }
      // Sincroniza en segundo plano con lo guardado en la nube.
      cargar(true);
    } catch (err) {
      avisar('error', err.message);
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (p) => {
    if (!window.confirm(`¿Eliminar el producto "${p.nombre}" del catálogo?`)) return;
    const anteriores = productos;
    setProductos((prev) => prev.filter((x) => String(x.id) !== String(p.id)));
    try {
      await api.del('/api/catalogo/' + p.id);
      avisar('exito', 'Producto eliminado.');
      cargar(true);
    } catch (err) {
      setProductos(anteriores);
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
            <p>Moda, Productos, Accesorios y detalles que enamoran. Consulta disponibilidad por WhatsApp.</p>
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

      {esAdmin && (
        <div className="card" style={{ marginTop: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <div>
              <h3 style={{ margin: 0 }}>👀 Visitas al catálogo</h3>
              <p className="hint" style={{ margin: '4px 0 0' }}>
                Personas que abrieron el link público de productos. El conteo es por mes y vuelve a empezar en 1 cada mes. “Personas distintas” cuenta dispositivos/navegadores únicos, sin datos personales.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                value={mesSeleccionado}
                onChange={(e) => setMesSeleccionado(e.target.value)}
                aria-label="Mes de visitas"
                style={{ width: 'auto', minWidth: 150, padding: '6px 10px' }}
              >
                {mesesDisponibles.map((m) => (
                  <option key={m} value={m}>{etiquetaMes(m)}</option>
                ))}
              </select>
              <button type="button" className="btn-secundario" onClick={cargarVisitas} disabled={cargandoVisitas}>
                {cargandoVisitas ? 'Actualizando...' : '🔄 Actualizar'}
              </button>
            </div>
          </div>

          {errorVisitas ? (
            <p className="hint" style={{ color: '#b91c1c', margin: '10px 0 0' }}>{errorVisitas}</p>
          ) : (
            <>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
                {[
                  { etiqueta: 'Visitas de ' + etiquetaMes(mesSeleccionado), valor: resumenVisitas.total, color: '#1d4ed8' },
                  { etiqueta: 'Personas distintas del mes', valor: resumenVisitas.personas, color: '#047857' },
                  { etiqueta: 'Visitas de hoy', valor: resumenVisitas.hoy, color: '#b45309' }
                ].map((d) => (
                  <div
                    key={d.etiqueta}
                    style={{
                      flex: '1 1 150px', minWidth: 140, padding: '10px 14px', borderRadius: 10,
                      border: '1px solid #e2e8f0', background: '#f8fafc'
                    }}
                  >
                    <div style={{ fontSize: 26, fontWeight: 800, color: d.color, lineHeight: 1.1 }}>{d.valor}</div>
                    <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>{d.etiqueta}</div>
                  </div>
                ))}
              </div>

              {visitasDelMes.length > 0 && (
                <details style={{ marginTop: 12 }}>
                  <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 13, color: '#334155' }}>
                    Ver últimas visitas de {etiquetaMes(mesSeleccionado)} ({Math.min(visitasDelMes.length, 50)})
                  </summary>
                  <ul style={{ margin: '8px 0 0', paddingLeft: 18, fontSize: 12, color: '#475569', maxHeight: 220, overflowY: 'auto' }}>
                    {visitasDelMes.slice(0, 50).map((v) => (
                      <li key={v.id}>{formatearFechaHora(v.created_at)}</li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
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
                  {p.codigo && <span className="catalogo-codigo">Código: {p.codigo}</span>}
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
                      {consultandoId === p.id ? '⏳ Preparando...' : (
                        <>
                          <span className="catalogo-txt-largo">📲 Preguntar si está disponible</span>
                          <span className="catalogo-txt-corto">📲 Preguntar</span>
                        </>
                      )}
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
          <div
            className="catalogo-visor-contenido"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={(e) => { visorSwipe.current = e.touches[0] ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }}
            onTouchEnd={(e) => {
              const inicio = visorSwipe.current;
              visorSwipe.current = null;
              const t = e.changedTouches && e.changedTouches[0];
              if (!inicio || !t) return;
              const dx = t.clientX - inicio.x;
              const dy = t.clientY - inicio.y;
              if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) moverVisor(dx < 0 ? 1 : -1);
            }}
          >
            <img
              src={visor.imagenes[visor.indice].url}
              alt={visor.nombre}
              className="catalogo-visor-img"
            />
            <div className="catalogo-visor-pie">
              <strong>{visor.nombre}{visor.codigo ? ' · Código: ' + visor.codigo : ''}</strong>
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
                <p className="sub">Agrega el código, el nombre, una descripción y las fotos o videos del producto.</p>
              </div>
              <button type="button" className="modal-entrega-cerrar" onClick={cerrarModal} title="Cerrar ventana">✕</button>
            </div>

            <div className="modal-entrega-cuerpo">
              <form onSubmit={guardar}>
                <div style={{ marginBottom: 12 }}>
                  <label style={{ fontWeight: 700, fontSize: 13, color: '#0f172a', marginBottom: 4, display: 'block' }}>
                    Código del producto *
                  </label>
                  <input
                    name="codigo"
                    value={form.codigo}
                    onChange={cambiar}
                    placeholder="Ej: CJ-001"
                    required
                    autoFocus
                  />
                </div>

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
