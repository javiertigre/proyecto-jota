import { useEffect, useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';
import { api } from '../api.js';
import Paginacion from './Paginacion.jsx';
import Pendientes from './Pendientes.jsx';
import { actualizarPendienteGuardado, leerPendientesGuardados, sincronizarPendientesCloud } from '../data/pendientes.js';

const POR_PAGINA = 10;

const hoyISO = () => {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

const MESES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const fechaEnTexto = (iso) => {
  const [y, m, d] = String(iso || hoyISO()).split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  const texto = DIAS[fecha.getDay()] + ', ' + d + ' de ' + MESES[m - 1] + ' de ' + y;
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

const normalizar = (s) => String(s || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

// ===== Mensaje Capri (aviso de agenda de entregas por WhatsApp) =====
const CELULAR_CAPRI = '77703484';

// Fecha en mayúsculas para el mensaje: "MIERCOLES 25 DE NOVIEMBRE".
const fechaParaMensaje = (iso) => {
  const [y, m, d] = String(iso || hoyISO()).split('-').map(Number);
  const fecha = new Date(y, m - 1, d);
  const texto = DIAS[fecha.getDay()] + ' ' + d + ' DE ' + MESES[m - 1];
  return normalizar(texto).toUpperCase();
};

const mensajeCapri = (iso) => `Buen día estimad@s caserit@s!!! ☺️☺️ Deseando a ustedes un excelente inicio de semana, que sea de bendición en sus fuentes laborales y éxitos en sus emprendimientos.

ABRIMOS AGENDA de entregas Locales y Envíos al Interior, del día ${fechaParaMensaje(iso)}, escríbenos al interno 📲${CELULAR_CAPRI} para coordinar.

Por favor sólo agenden, informen o coordinen las personas que realmente recogerán sus compritas caserit@s.,.. No nos hagan llevar en vano 🙏🏼

El servicio de PAQUETERIA se deja en alrededores de los puntos de entrega, los códigos se enviarán por la tarde el dia de mañana 😉

La agenda se cierra hoy a las 20:00,
Tomen sus previsiones caserit@s, pasado el horario ya no podré alistar más pedidos.🙏🏼🙏🏼🙏🏼`;

// Reduce fotos muy pesadas para que WhatsApp pueda compartirlas sin problemas.
const prepararImagen = (file) => new Promise((resolver, rechazar) => {
  if (!file || !/^image\//i.test(file.type || '')) {
    rechazar(new Error('Selecciona un archivo de imagen.'));
    return;
  }
  if (file.size <= 2.5 * 1024 * 1024) {
    resolver(file);
    return;
  }
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const max = 1600;
    const escala = Math.min(1, max / Math.max(img.width || max, img.height || max));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round((img.width || max) * escala));
    canvas.height = Math.max(1, Math.round((img.height || max) * escala));
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    canvas.toBlob((blob) => {
      if (!blob) {
        rechazar(new Error('No se pudo procesar la imagen.'));
        return;
      }
      const nombre = (file.name || 'imagen').replace(/\.[^.]+$/, '') + '.jpg';
      resolver(new File([blob], nombre, { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    rechazar(new Error('No se pudo abrir la imagen.'));
  };
  img.src = url;
});

const nombreCompleto = (c) => [c?.nombre, c?.apellido_paterno, c?.apellido_materno]
  .filter(Boolean)
  .join(' ');

const textoCliente = (c) => nombreCompleto(c) + (c?.celular ? ' — ' + c.celular : '');

// Reporte interior: nombre completo y del último apellido solo la inicial + punto.
const nombreCortoReporte = (nombre) => {
  const partes = String(nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length < 2) return partes.join(' ');
  const ultimo = partes.pop();
  return `${partes.join(' ')} ${ultimo.charAt(0).toUpperCase()}.`;
};

// Clave del celular para detectar duplicados (solo dígitos, últimos 8).
const claveCelular = (valor) => {
  const digitos = String(valor ?? '').replace(/\D/g, '');
  return digitos.length > 8 ? digitos.slice(-8) : digitos;
};

const textoLugar = (l) => l
  ? l.lugar + ' — ' + l.ciudad + (l.detalle ? ' (' + l.detalle + ')' : '')
  : '';

const DESTINOS_INTERIOR = [
  'Cochabamba', 'Santa Cruz', 'Oruro', 'Potosí', 'Sucre', 'Tarija',
  'Trinidad', 'Cobija', 'Montero', 'Quillacollo', 'Sacaba', 'Riberalta',
  'Yacuiba', 'Villazón', 'Tupiza', 'Llallagua', 'Uyuni'
];

// Paleta de colores para los puntos de entrega. Se asigna de forma estable
// según el orden del listado de lugares (Lugares de Entrega).
const COLORES_PUNTOS = [
  { fondo: '#dcfce7', borde: '#86efac', solido: '#16a34a', texto: '#14532d' }, // verde
  { fondo: '#dbeafe', borde: '#93c5fd', solido: '#2563eb', texto: '#1e3a8a' }, // azul
  { fondo: '#ede9fe', borde: '#c4b5fd', solido: '#7c3aed', texto: '#4c1d95' }, // violeta
  { fondo: '#fef3c7', borde: '#fcd34d', solido: '#d97706', texto: '#78350f' }, // ámbar
  { fondo: '#fce7f3', borde: '#f9a8d4', solido: '#db2777', texto: '#831843' }, // rosa
  { fondo: '#ccfbf1', borde: '#5eead4', solido: '#0d9488', texto: '#134e4a' }, // verde azulado
  { fondo: '#ffedd5', borde: '#fdba74', solido: '#ea580c', texto: '#7c2d12' }, // naranja
  { fondo: '#e0e7ff', borde: '#a5b4fc', solido: '#4f46e5', texto: '#312e81' }, // índigo
  { fondo: '#ecfccb', borde: '#bef264', solido: '#65a30d', texto: '#365314' }, // lima
  { fondo: '#ffe4e6', borde: '#fda4af', solido: '#e11d48', texto: '#881337' }, // rojo
  { fondo: '#cffafe', borde: '#67e8f9', solido: '#0891b2', texto: '#164e63' }, // cian
  { fondo: '#f3e8ff', borde: '#d8b4fe', solido: '#9333ea', texto: '#581c87' }  // púrpura
];
const COLOR_INTERIOR = { fondo: '#e0f2fe', borde: '#7dd3fc', solido: '#0284c7', texto: '#0c4a6e' };
const COLOR_SIN_LUGAR = { fondo: '#f1f5f9', borde: '#cbd5e1', solido: '#64748b', texto: '#334155' };
const COLOR_ALERTA = { fondo: '#fed7aa', borde: '#fdba74', solido: '#ea580c', texto: '#7c2d12' };
// Colores reservados: 0 = Paquetería El Alto, 1 = Paquetería La Paz, 2 = Teleférico Morado, 4 = INFOCAL.
// El resto de puntos usa los índices libres para que no se repitan colores.
const INDICES_PUNTOS_LIBRES = [3, 5, 6, 7, 8, 9, 10, 11];

// Estados posibles de una entrega. "D" = Deuda (se pinta la fila de naranja).
const ESTADO_TEXTO = {
  P: '⏳ Pendiente',
  D: '💳 Deuda',
  E: '✅ Entregado'
};
const textoEstado = (estado) => ESTADO_TEXTO[estado] || ESTADO_TEXTO.P;
const esDeuda = (r) => !!r && ((r.estado || 'P') === 'D' || !!r.deuda);

// ¿Dos filas corresponden al mismo cliente? (últimos 8 dígitos del celular o nombre normalizado)
const mismoClienteReporte = (a, b) => {
  const ca = String(a.cliente_celular || '').replace(/\D/g, '');
  const cb = String(b.cliente_celular || '').replace(/\D/g, '');
  if (ca.length >= 7 && cb.length >= 7 && ca.slice(-8) === cb.slice(-8)) return true;
  const na = normalizar(a.cliente_nombre);
  return !!na && na === normalizar(b.cliente_nombre);
};

const formVacio = (tipo = 'LP') => ({
  id: null,
  tipo,
  destino: '',
  cliente_id: '',
  cliente_nombre: '',
  cliente_celular: '',
  lugar_entrega_id: '',
  lugar_texto: '',
  fecha_entrega: hoyISO(),
  estado: 'P',
  observacion: ''
});

export default function SolicitudesEntrega({ avisar }) {
  const [registros, setRegistros] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [lugares, setLugares] = useState([]);
  const [destinosLista, setDestinosLista] = useState(DESTINOS_INTERIOR);
  const [cargando, setCargando] = useState(false);
  const [faltaTabla, setFaltaTabla] = useState(false);
  const [fechaFiltro, setFechaFiltro] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [clienteTexto, setClienteTexto] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('LP');
  const [pagina, setPagina] = useState(1);
  const [form, setForm] = useState(formVacio);
  const [guardando, setGuardando] = useState(false);
  const [buscandoUbicacion, setBuscandoUbicacion] = useState(false);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [mostrarPendientes, setMostrarPendientes] = useState(false);
  const [versionPendientes, setVersionPendientes] = useState(0);
  const [pendienteEditarId, setPendienteEditarId] = useState('');
  const [reporte, setReporte] = useState(null);
  const [textoElAltoReporte, setTextoElAltoReporte] = useState('');
  const [generandoImagenReporte, setGenerandoImagenReporte] = useState(false);
  const reporteIframeRef = useRef(null);

  // Los pendientes viven en localStorage: refrescamos el listado cuando cambian.
  useEffect(() => {
    const refrescar = () => setVersionPendientes((v) => v + 1);
    window.addEventListener('jota-pendientes-actualizados', refrescar);
    window.addEventListener('storage', refrescar);
    return () => {
      window.removeEventListener('jota-pendientes-actualizados', refrescar);
      window.removeEventListener('storage', refrescar);
    };
  }, []);

  // Sincroniza los pendientes con la nube para que el celular vea los mismos datos que la web.
  useEffect(() => {
    let activo = true;
    const sincronizar = () => {
      sincronizarPendientesCloud().then(() => {
        if (activo) setVersionPendientes((v) => v + 1);
      });
    };
    sincronizar();
    const id = setInterval(sincronizar, 10000);
    const alVolver = () => { if (document.visibilityState === 'visible') sincronizar(); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      activo = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, []);

  // Mensaje Capri
  const [mostrarMensaje, setMostrarMensaje] = useState(false);
  const [fechaMensaje, setFechaMensaje] = useState(hoyISO());
  const [mensajeTexto, setMensajeTexto] = useState(() => mensajeCapri(hoyISO()));
  const [imagenMensaje, setImagenMensaje] = useState(null);
  const [preparandoImagen, setPreparandoImagen] = useState(false);
  const [enviandoMensaje, setEnviandoMensaje] = useState(false);

  async function cargar() {
    if (!fechaFiltro) {
      setRegistros([]);
      setCargando(false);
      return;
    }
    setCargando(true);
    try {
      const params = new URLSearchParams();
      params.set('desde', fechaFiltro);
      params.set('hasta', fechaFiltro);
      const r = await api.get('/api/registro-entregas?' + params.toString());
      setRegistros(r.items || []);
      setFaltaTabla(false);
    } catch (err) {
      if (/registro_entregas/i.test(err.message)) {
        setFaltaTabla(true);
        setRegistros([]);
      } else {
        avisar('error', err.message);
      }
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    let activo = true;
    Promise.all([
      api.get('/api/clientes'),
      api.get('/api/entregas'),
      api.get('/api/ciudades').catch(() => ({ ciudades: [] }))
    ])
      .then(([rc, rl, rci]) => {
        if (!activo) return;
        setClientes(rc.clientes || []);
        setLugares(rl.entregas || []);
        if (rci && rci.ciudades && rci.ciudades.length > 0) {
          const nombres = rci.ciudades.map((c) => c.ciudad || c.nombre).filter(Boolean);
          const unicos = [...new Set([...nombres, ...DESTINOS_INTERIOR])];
          setDestinosLista(unicos);
        }
      })
      .catch((err) => { if (activo) avisar('error', err.message); });
    return () => { activo = false; };
  }, []);

  useEffect(() => {
    if (fechaFiltro) {
      cargar();
    } else {
      setRegistros([]);
      setCargando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fechaFiltro]);

  const lugarRecogidaDe = (r) => lugares.find((x) => String(x.id) === String(r.lugar_entrega_id));

  const textoRecogida = (r) => {
    const l = lugarRecogidaDe(r);
    return l ? textoLugar(l) : '';
  };

  const esPaqueteria = (r) => {
    const l = lugarRecogidaDe(r);
    return normalizar([l?.lugar, l?.ciudad, l?.detalle].filter(Boolean).join(' '))
      .includes('paqueteria');
  };

  const esZonaSur = (r) => {
    if (!esPaqueteria(r)) return false;
    const l = lugarRecogidaDe(r);
    return normalizar([l?.lugar, l?.ciudad, l?.detalle].filter(Boolean).join(' '))
      .includes('zona sur');
  };

  const ciudadReporte = (r) => {
    if (esZonaSur(r)) return 'zonasur';
    const l = lugarRecogidaDe(r);
    const texto = normalizar([l?.lugar, l?.ciudad, l?.detalle].filter(Boolean).join(' '));
    if (texto.includes('el alto')) return 'elalto';
    if (texto.includes('la paz')) return 'lapaz';
    return '';
  };

  const colorReporte = (r) => {
    if (esDeuda(r) || String(r.observacion || '').trim()) return 'naranja';
    if (!esPaqueteria(r)) return '';
    const ciudad = ciudadReporte(r);
    if (ciudad === 'elalto') return 'verde';
    if (ciudad === 'lapaz' || ciudad === 'zonasur') return 'azul';
    return '';
  };

  // Color asignado a cada punto de entrega (el mismo del cuadro de conteo).
  const indiceLugar = (id) => {
    const i = lugares.findIndex((x) => String(x.id) === String(id));
    return i >= 0 ? i : Math.abs(Number(id) || 0);
  };
  const colorDeLugar = (l) => {
    const texto = normalizar([l?.lugar, l?.ciudad, l?.detalle].filter(Boolean).join(' '));
    if (texto.includes('infocal')) return COLORES_PUNTOS[4]; // rosado
    if (texto.includes('morado')) return COLORES_PUNTOS[2]; // morado (Teleférico Morado)
    if (texto.includes('paqueteria')) {
      if (texto.includes('el alto')) return COLORES_PUNTOS[0]; // verde
      if (texto.includes('la paz')) return COLORES_PUNTOS[1]; // azul
    }
    // El resto de puntos usa los colores libres (sin repetir los reservados).
    const i = indiceLugar(l.id);
    return COLORES_PUNTOS[INDICES_PUNTOS_LIBRES[i % INDICES_PUNTOS_LIBRES.length]];
  };

  // Color de la fila del listado. Mantiene el naranja para deuda u observación;
  // el resto de filas usan el color propio de su punto de entrega.
  const colorFila = (r) => {
    if (esDeuda(r) || String(r.observacion || '').trim()) return COLOR_ALERTA;
    const l = lugarRecogidaDe(r);
    if (l) return colorDeLugar(l);
    if (r.tipo === 'INT' || r.destino) return COLOR_INTERIOR;
    return COLOR_SIN_LUGAR;
  };

  // Pendientes con lugar de entrega asignado: se muestran en el listado de entregas
  // como filas "PEND." (sin crear duplicados si el cliente ya tiene una entrega).
  const pendientesConLugar = useMemo(() => {
    const salida = [];
    leerPendientesGuardados().forEach((p) => {
      if (String(p.estado || 'P').toUpperCase() === 'E') return;
      const nombreLugar = String(p.lugarEntrega || '').trim();
      if (!nombreLugar) return;
      const l = (p.lugarEntregaId !== undefined && p.lugarEntregaId !== null && p.lugarEntregaId !== ''
        && lugares.find((x) => String(x.id) === String(p.lugarEntregaId)))
        || lugares.find((x) => normalizar(x.lugar) === normalizar(nombreLugar));
      if (!l) return;
      const txt = normalizar([l.lugar, l.ciudad, l.detalle].filter(Boolean).join(' '));
      const esLp = txt.includes('la paz') || txt.includes('el alto') || txt.includes('zona sur');
      const tipo = esLp ? 'LP' : 'INT';
      salida.push({
        id: 'pend-' + p.id,
        esPendienteLista: true,
        pendienteId: p.id,
        cliente_nombre: p.nombre || '',
        cliente_celular: p.celular || '',
        lugar_entrega_id: l.id,
        lugar_texto: p.ubicacion || '',
        tipo,
        destino: tipo === 'INT' ? (p.descripcion || l.ciudad || l.lugar || '—') : '',
        fecha_entrega: '',
        estado: String(p.estado || 'P').toUpperCase() === 'D' ? 'D' : 'P',
        observacion: p.descripcion || '',
        lugarForzado: l
      });
    });
    return salida;
  }, [versionPendientes, lugares]); // eslint-disable-line react-hooks/exhaustive-deps

  const registrosListado = useMemo(() => {
    const extras = [];
    pendientesConLugar.forEach((p) => {
      if (extras.some((x) => mismoClienteReporte(x, p))) return;
      if (registros.some((r) => mismoClienteReporte(r, p))) return;
      extras.push(p);
    });
    return [...extras, ...registros];
  }, [registros, pendientesConLugar]);

  const t = normalizar(busqueda.trim());
  const filtrados = registrosListado.filter((r) => {
    if (filtroEstado && r.estado !== filtroEstado) return false;
    if (filtroTipo && (r.tipo || (r.destino ? 'INT' : 'LP')) !== filtroTipo) return false;
    if (!t) return true;
    return normalizar([
      r.cliente_nombre,
      r.cliente_celular,
      r.lugar_texto,
      r.destino,
      r.tipo === 'INT' ? 'interior' : 'la paz',
      textoRecogida(r),
      r.observacion
    ].filter(Boolean).join(' ')).includes(t);
  });

  const paginados = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const total = filtrados.length;
  const pendientes = filtrados.filter((r) => (r.estado || 'P') === 'P').length;
  const deudas = filtrados.filter((r) => r.estado === 'D').length;
  const entregadas = filtrados.filter((r) => r.estado === 'E').length;

  // Conteo de entregas por punto de entrega (según los filtros aplicados).
  // Se agrupa por el id del lugar para diferenciar, por ejemplo,
  // "Paquetería · La Paz" de "Paquetería · El Alto".
  const conteoPorLugar = (() => {
    const mapa = new Map();
    const agregar = (clave, datos) => {
      const actual = mapa.get(clave);
      if (actual) {
        actual.cantidad += 1;
        return;
      }
      mapa.set(clave, { ...datos, cantidad: 1 });
    };
    filtrados.forEach((r) => {
      const l = lugarRecogidaDe(r);
      if (l) {
        agregar('lugar-' + l.id, {
          clave: 'lugar-' + l.id,
          nombre: l.lugar || 'Punto de entrega',
          ciudad: l.ciudad || '',
          detalle: l.detalle || '',
          color: colorDeLugar(l)
        });
      } else if (r.tipo === 'INT' || r.destino) {
        const destino = r.destino || 'Sin destino';
        agregar('int-' + normalizar(destino), {
          clave: 'int-' + normalizar(destino),
          nombre: 'Interior',
          ciudad: destino,
          detalle: '',
          color: COLOR_INTERIOR
        });
      } else {
        agregar('sin-lugar', {
          clave: 'sin-lugar',
          nombre: 'Sin lugar asignado',
          ciudad: '',
          detalle: '',
          color: COLOR_SIN_LUGAR
        });
      }
    });
    return [...mapa.values()].sort((a, b) =>
      b.cantidad - a.cantidad
      || a.nombre.localeCompare(b.nombre, 'es', { numeric: true })
      || a.ciudad.localeCompare(b.ciudad, 'es', { numeric: true })
    );
  })();

  const clientesOrdenados = [...clientes].sort((a, b) =>
    normalizar(nombreCompleto(a)).localeCompare(normalizar(nombreCompleto(b)), 'es', { numeric: true })
  );

  useEffect(() => { setPagina(1); }, [fechaFiltro, busqueda, filtroEstado, filtroTipo]);
  useEffect(() => {
    setPagina((p) => Math.min(p, Math.max(1, Math.ceil(filtrados.length / POR_PAGINA))));
  }, [filtrados.length]);

  const cambiar = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const abrirFormulario = (tipo) => {
    const f = formVacio(tipo);
    if (fechaFiltro) {
      f.fecha_entrega = fechaFiltro;
    }
    setForm(f);
    setClienteTexto('');
    setMostrarFormulario(true);
  };

  const cargarUbicacionCliente = async (cliente) => {
    if (!cliente) return;
    setBuscandoUbicacion(true);
    try {
      const params = new URLSearchParams();
      if (cliente.celular) params.set('celular', cliente.celular);
      else params.set('nombre', nombreCompleto(cliente));
      const r = await api.get('/api/solicitudes?' + params.toString());
      const ubicaciones = [];
      (r.items || []).forEach((it) => {
        const u = it.venta?.ubicacion;
        if (u && u !== '—' && !ubicaciones.includes(u)) ubicaciones.push(u);
      });
      setForm((f) => String(f.cliente_id) === String(cliente.id)
        ? { ...f, lugar_texto: ubicaciones.join(' / ') }
        : f);
    } catch (err) {
      avisar('error', err.message);
    } finally {
      setBuscandoUbicacion(false);
    }
  };

  const cambiarClienteTexto = (e) => {
    const valor = e.target.value;
    setClienteTexto(valor);
    const c = clientes.find((x) => textoCliente(x) === valor);
    setForm((f) => ({
      ...f,
      cliente_id: c ? String(c.id) : '',
      cliente_nombre: c ? nombreCompleto(c) : '',
      cliente_celular: c ? (c.celular || '') : '',
      lugar_entrega_id: '',
      lugar_texto: ''
    }));
    if (c) cargarUbicacionCliente(c);
  };

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.cliente_nombre.trim()) {
      avisar('error', 'Escribe o selecciona el cliente.');
      return;
    }
    if (form.tipo === 'LP' && !form.lugar_entrega_id) {
      avisar('error', 'Selecciona el lugar donde recogerá su pedido.');
      return;
    }
    if (form.tipo === 'INT' && !form.destino.trim()) {
      avisar('error', 'Elige o escribe la ciudad de destino de la entrega.');
      return;
    }
    if (!form.lugar_texto.trim()) {
      avisar('error', 'El lugar donde se encuentra el pedido es obligatorio.');
      return;
    }
    if (!form.fecha_entrega) {
      avisar('error', 'Elige la fecha de entrega.');
      return;
    }
    const clave = claveCelular(form.cliente_celular);
    const idCliente = form.cliente_id ? String(form.cliente_id) : '';
    if (clave.length >= 7 || idCliente) {
      const duplicado = registros.find((r) =>
        String(r.id) !== String(form.id || '') &&
        r.fecha_entrega === form.fecha_entrega &&
        (
          (clave.length >= 7 && claveCelular(r.cliente_celular) === clave) ||
          (idCliente && String(r.cliente_id || '') === idCliente)
        )
      );
      if (duplicado) {
        avisar('error', 'Ya existe una entrega para ' + (duplicado.cliente_nombre || form.cliente_nombre) +
          ' en esa fecha. No se puede registrar dos veces el mismo celular.');
        return;
      }
    }
    setGuardando(true);
    try {
      const payload = {
        ...form,
        cliente_id: form.cliente_id || null,
        lugar_entrega_id: form.tipo === 'LP' ? (form.lugar_entrega_id || null) : null,
        lugar_texto: form.lugar_texto.trim(),
        tipo: form.tipo || 'LP',
        destino: form.tipo === 'INT' ? form.destino.trim() : null
      };
      if (form.id) {
        await api.put('/api/registro-entregas/' + form.id, payload);
        avisar('exito', form.tipo === 'INT' ? 'Entrega al interior actualizada.' : 'Entrega actualizada.');
      } else {
        await api.post('/api/registro-entregas', payload);
        avisar('exito', form.tipo === 'INT' ? 'Entrega al interior agregada al listado.' : 'Entrega agregada al listado.');
      }
      const fechaGuardada = form.fecha_entrega;
      setForm(formVacio());
      setClienteTexto('');
      setMostrarFormulario(false);
      if (fechaGuardada) {
        if (fechaFiltro === fechaGuardada) {
          await cargar();
        } else {
          setFechaFiltro(fechaGuardada);
        }
      }
    } catch (err) {
      avisar('error', err.message);
    } finally {
      setGuardando(false);
    }
  };

  const editar = (r) => {
    setMostrarFormulario(true);
    const cli = r.cliente_id ? clientes.find((c) => String(c.id) === String(r.cliente_id)) : null;
    setClienteTexto(cli ? textoCliente(cli) : '');
    setForm({
      id: r.id,
      tipo: r.tipo || (r.destino ? 'INT' : 'LP'),
      destino: r.destino || '',
      cliente_id: r.cliente_id ? String(r.cliente_id) : '',
      cliente_nombre: r.cliente_nombre || '',
      cliente_celular: r.cliente_celular || '',
      lugar_entrega_id: r.lugar_entrega_id ? String(r.lugar_entrega_id) : '',
      lugar_texto: r.lugar_texto || '',
      fecha_entrega: r.fecha_entrega || hoyISO(),
      estado: r.estado || 'P',
      observacion: r.observacion || ''
    });
  };

  const cancelar = () => {
    setForm(formVacio());
    setClienteTexto('');
  };

  const eliminar = async (r) => {
    if (!window.confirm('¿Eliminar la entrega de ' + r.cliente_nombre + '?')) return;
    try {
      await api.del('/api/registro-entregas/' + r.id);
      if (String(form.id) === String(r.id)) {
        setForm(formVacio());
        setMostrarFormulario(false);
      }
      avisar('exito', 'Entrega eliminada.');
      await cargar();
    } catch (err) {
      avisar('error', err.message);
    }
  };

  const entregar = async (r) => {
    if (!window.confirm('¿Marcar como ENTREGADO a ' + r.cliente_nombre + '?')) return;
    try {
      await api.post('/api/registro-entregas/' + r.id + '/entregar', { fecha_entrega: r.fecha_entrega || hoyISO() });
      avisar('exito', 'Entrega marcada como entregada.');
      await cargar();
    } catch (err) {
      avisar('error', err.message);
    }
  };

  // Fila virtual del listado: es un pendiente con lugar de entrega asignado.
  const entregarPendiente = (r) => {
    if (!window.confirm('¿Marcar como ENTREGADO a ' + r.cliente_nombre + '?')) return;
    actualizarPendienteGuardado(r.pendienteId, { estado: 'E' });
    avisar('exito', 'Pendiente marcado como entregado. Ahora está en la pestaña Entregados de PENDIENTES.');
  };

  const editarPendiente = (r) => {
    setPendienteEditarId(r.pendienteId);
    setMostrarPendientes(true);
  };

  // ===== Mensaje Capri: aviso de agenda por WhatsApp =====
  useEffect(() => () => {
    if (imagenMensaje?.url) URL.revokeObjectURL(imagenMensaje.url);
  }, [imagenMensaje]);

  const abrirMensajeCapri = () => {
    const f = fechaFiltro || hoyISO();
    setFechaMensaje(f);
    setMensajeTexto(mensajeCapri(f));
    setMostrarMensaje(true);
  };

  const cambiarFechaMensaje = (valor) => {
    setFechaMensaje(valor);
    if (valor) setMensajeTexto(mensajeCapri(valor));
  };

  const cargarImagenMensaje = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    setPreparandoImagen(true);
    try {
      const listo = await prepararImagen(file);
      const url = URL.createObjectURL(listo);
      setImagenMensaje({ file: listo, url, nombre: listo.name || 'imagen.jpg' });
    } catch (err) {
      avisar('error', err.message);
    } finally {
      setPreparandoImagen(false);
    }
  };

  const quitarImagenMensaje = () => setImagenMensaje(null);

  const descargarArchivo = (blob, nombre) => {
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = nombre;
    enlace.style.display = 'none';
    document.body.appendChild(enlace);
    enlace.click();
    enlace.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  };

  const descargarImagenMensaje = () => {
    if (!imagenMensaje?.file) {
      avisar('error', 'Primero sube una imagen.');
      return;
    }
    descargarArchivo(imagenMensaje.file, imagenMensaje.nombre || ('mensaje-capri-' + (fechaMensaje || hoyISO()) + '.jpg'));
  };

  const enviarMensajeCapri = async () => {
    const texto = mensajeTexto.trim();
    if (!texto) {
      avisar('error', 'El mensaje está vacío.');
      return;
    }
    const archivo = imagenMensaje?.file || null;
    const nombreArchivo = imagenMensaje?.nombre || ('mensaje-capri-' + (fechaMensaje || hoyISO()) + '.jpg');
    setEnviandoMensaje(true);
    try {
      // En móvil: compartir imagen + texto con el menú del sistema (WhatsApp).
      if (archivo && navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try {
          await navigator.share({ files: [archivo], text: texto, title: 'Mensaje Capri' });
          setMostrarMensaje(false);
          avisar('exito', 'Mensaje compartido. Elige WhatsApp y el contacto ' + CELULAR_CAPRI + '.');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
          // Si falla el compartir nativo, seguimos con el envío por enlace.
        }
      }
      // En escritorio: descargar la imagen y abrir el chat con el texto listo.
      if (archivo) descargarArchivo(archivo, nombreArchivo);
      window.open('https://wa.me/591' + CELULAR_CAPRI + '?text=' + encodeURIComponent(texto), '_blank');
      setMostrarMensaje(false);
      avisar(
        'exito',
        archivo
          ? 'Imagen descargada. En el chat de WhatsApp adjunta la imagen y envía el mensaje.'
          : 'Se abrió el chat de WhatsApp con el mensaje listo para enviar.'
      );
    } catch (err) {
      avisar('error', err.message);
    } finally {
      setEnviandoMensaje(false);
    }
  };

  // Pendientes con lugar de entrega asignado (desde el modal PENDIENTES) para incluirlos en el reporte.
  const pendientesParaReporte = (tipo) => {
    const salida = [];
    leerPendientesGuardados().forEach((p) => {
      if (String(p.estado || 'P').toUpperCase() === 'E') return;
      const nombreLugar = String(p.lugarEntrega || '').trim();
      if (!nombreLugar) return;
      const l = (p.lugarEntregaId !== undefined && p.lugarEntregaId !== null && p.lugarEntregaId !== ''
        && lugares.find((x) => String(x.id) === String(p.lugarEntregaId)))
        || lugares.find((x) => normalizar(x.lugar) === normalizar(nombreLugar));
      if (!l) return;
      const txt = normalizar([l.lugar, l.ciudad, l.detalle].filter(Boolean).join(' '));
      const esLp = txt.includes('la paz') || txt.includes('el alto') || txt.includes('zona sur');
      if (tipo === 'LP' && !esLp) return;
      if (tipo === 'INT' && esLp) return;
      salida.push({
        cliente_nombre: p.nombre || '',
        cliente_celular: p.celular || '',
        lugar_entrega_id: l.id,
        tipo,
        destino: tipo === 'INT' ? (p.descripcion || l.ciudad || l.lugar || '—') : '',
        estado: String(p.estado || 'P').toUpperCase() === 'D' ? 'D' : 'P',
        observacion: p.descripcion || '',
        esPendienteLista: true,
        lugarForzado: l
      });
    });
    return salida;
  };

  // Antes de generar un reporte, trae la última versión de la nube para no usar
  // datos viejos si se cambió algo desde otra computadora o celular.
  const sincronizarParaReporte = async () => {
    try {
      await sincronizarPendientesCloud();
    } catch { /* el reporte se genera con lo que haya */ }
    setVersionPendientes((v) => v + 1);
  };

  const imprimirReporte = async () => {
    await sincronizarParaReporte();
    const baseReporte = filtrados.filter((r) => !r.esPendienteLista && (r.tipo || 'LP') !== 'INT');
    const extras = pendientesParaReporte('LP').filter((p) => !baseReporte.some((r) => mismoClienteReporte(r, p)));
    const datosReporte = [...baseReporte, ...extras];
    if (!datosReporte.length) {
      avisar('error', 'No hay entregas de La Paz para generar el reporte.');
      return;
    }
    const escH = (v) => String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const colores = { verde: '#bbf7d0', azul: '#bfdbfe', naranja: '#fde047' };
    // La columna de Paquetería Zona Sur solo se muestra si hay entregas de ese punto.
    const hayZonaSur = datosReporte.some((r) => esZonaSur(r));
    const filas = datosReporte.map((r, i) => {
      const color = colorReporte(r);
      const fondo = colores[color] || '';
      const esNaranja = color === 'naranja';
      const ciudad = ciudadReporte(r);
      const lugar = escH(textoRecogida(r) || '—');
      // En Zona Sur solo mostramos el nombre del punto, sin la dirección (ej. Calle 8 de Calacoto).
      const lugarZonaSur = escH(
        (() => {
          const l = lugarRecogidaDe(r);
          return l?.lugar && normalizar(l.lugar).includes('zona sur') ? l.lugar : 'PAQUETERÍA ZONA SUR';
        })()
      );
      // La deuda u observación pinta toda la fila de naranja;
      // las demás filas pintan solo la celda de su ciudad.
      const estiloFila = esNaranja ? ` style="background:${colores.naranja}"` : '';
      const estilo = (c) => (!esNaranja && ciudad === c && fondo)
        ? ` style="background:${fondo}"`
        : '';
      return `<tr${estiloFila}>
        <td class="col-n"${estiloFila}>${i + 1}</td>
        <td class="col-cliente"${estiloFila}>${escH(nombreCortoReporte(r.cliente_nombre))}${r.esPendienteLista ? ' <span style="font-size:9px;color:#b45309;font-weight:800">PEND.</span>' : ''}</td>
        <td class="col-lugar"${estiloFila}${estilo('elalto')}>${ciudad === 'elalto' ? lugar : ''}</td>
        <td class="col-lugar"${estiloFila}${estilo('lapaz')}>${ciudad === 'lapaz' ? lugar : ''}</td>
        ${hayZonaSur ? `<td class="col-lugar"${estiloFila}${estilo('zonasur')}>${ciudad === 'zonasur' ? lugarZonaSur : ''}</td>` : ''}
      </tr>`;
    }).join('');
    const fecha = fechaEnTexto(fechaFiltro || hoyISO());
    const [anioReporte, mesReporte, diaReporte] = String(fechaFiltro || hoyISO()).split('-').map(Number);
    const esSabado = new Date(anioReporte, mesReporte - 1, diaReporte).getDay() === 6;
    const subLugarElAlto = esSabado ? 'CEIBO' : 'INFOCAL';
    const totalElAlto = datosReporte.filter((r) => ciudadReporte(r) === 'elalto').length;
    const totalLaPaz = datosReporte.filter((r) => ciudadReporte(r) === 'lapaz').length;
    const logoUrl = window.location.origin + '/JC.jpeg';
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ENTREGAS DEPARTAMENTO DE LA PAZ</title><style>
      @page{size:A4 portrait;margin:14mm 13mm}
      *{box-sizing:border-box}
      body{font-family:'Segoe UI',Arial,sans-serif;color:#1f2937;margin:0;padding:18px 22px;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#eef2f7}
      .reporte{position:relative;overflow:hidden;max-width:980px;margin:0 auto;background:#fff;padding:26px 28px;border-radius:14px;box-shadow:0 10px 30px rgba(15,23,42,.08)}
      .fondo-logo{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0}
      .fondo-logo img{display:block;width:78%;max-width:680px;height:auto;opacity:.09;filter:grayscale(15%)}
      .reporte > *:not(.fondo-logo){position:relative;z-index:1}
      .cabecera{display:flex;align-items:center;gap:18px;padding-bottom:14px}
      .logo-box{width:88px;height:88px;border-radius:12px;border:1px solid #e5e7eb;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff;flex:0 0 auto}
      .logo-box img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}
      .titulo{flex:1;text-align:center}
      .marca{margin:0 0 6px;font-size:10px;letter-spacing:.24em;color:#92400e;font-weight:700;text-transform:uppercase}
      h1{margin:0;font-size:22px;letter-spacing:.04em;color:#111827;font-weight:800;text-transform:uppercase}
      .fecha{margin:7px 0 0;font-size:13px;color:#4b5563;font-weight:600}
      .sello{flex:0 0 auto;width:88px;text-align:center;font-size:9px;letter-spacing:.14em;color:#92400e;font-weight:700;line-height:1.5;border:1px solid #f3d19c;border-radius:10px;padding:10px 6px;background:#fffbeb}
      .barra{height:4px;background:linear-gradient(90deg,#111827 0%,#d97706 45%,#f59e0b 100%);border-radius:999px;margin:0 0 16px}
      .resumen{display:flex;gap:10px;margin-bottom:16px}
      .dato{flex:1;border:1px solid #e5e7eb;border-radius:10px;background:#f9fafb;padding:10px 12px}
      .dato span{display:block;font-size:9px;letter-spacing:.12em;color:#6b7280;font-weight:700;text-transform:uppercase;margin-bottom:4px}
      .dato strong{font-size:19px;color:#111827}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{border:1px solid #d1d5db;padding:9px 10px;vertical-align:middle;text-align:left}
      thead th{background:#111827;color:#fff;font-size:10px;letter-spacing:.1em;text-transform:uppercase;font-weight:700}
      thead .grupo-lugar{background:#b45309;border-color:#92400e;text-align:center;font-size:16px;letter-spacing:.18em;padding:12px 8px}
      thead .sub-lugar{background:#fef3c7;color:#78350f;text-align:center;border-color:#d97706;font-size:18px;letter-spacing:.14em;font-weight:800;padding:12px 8px}
      thead .sub-lugar small{display:block;margin-top:3px;font-size:11px;letter-spacing:.16em;color:#92400e;font-weight:700;text-transform:uppercase}
      .col-n{width:52px;text-align:center;color:#6b7280;font-weight:700}
      .col-cliente{font-weight:600}
      thead .th-cliente{text-align:center;vertical-align:middle;font-size:15px;letter-spacing:.14em}
      .col-lugar{text-align:center;font-size:12px}
      thead{display:table-header-group}tr{page-break-inside:avoid}
      .pie{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-top:14px}
      .leyenda{display:flex;flex-wrap:wrap;gap:14px;font-size:10px;color:#4b5563}
      .leyenda span{display:flex;align-items:center;gap:6px}
      .leyenda i{display:inline-block;width:16px;height:11px;border:1px solid #9ca3af;border-radius:2px}
      .generado{font-size:9px;color:#9ca3af;text-align:right;line-height:1.4}
      .no-print{display:flex;justify-content:center;gap:10px;margin-top:22px}
      .no-print button{padding:10px 20px;font-size:13px;font-weight:700;cursor:pointer;border:0;border-radius:8px;background:#111827;color:#fff}
      .no-print button:disabled{opacity:.65;cursor:wait}
      .no-print .btn-imagen{background:#16a34a}
      @media screen and (max-width:640px){
        body{padding:8px}
        .reporte{padding:14px 12px;border-radius:10px}
        .fondo-logo img{width:92%;opacity:.07}
        .cabecera{flex-wrap:wrap;justify-content:center;gap:10px;text-align:center}
        .logo-box{width:60px;height:60px}
        .titulo{flex:1 1 100%;order:3}
        .sello{display:none}
        h1{font-size:15px;letter-spacing:.01em;line-height:1.25}
        .marca{font-size:8px;letter-spacing:.16em}
        .fecha{font-size:11px;margin-top:5px}
        .barra{height:3px;margin-bottom:12px}
        .resumen{flex-wrap:wrap;gap:6px;margin-bottom:12px}
        .dato{flex:1 1 calc(50% - 6px);padding:8px;border-radius:8px}
        .dato span{font-size:8px;letter-spacing:.08em}
        .dato strong{font-size:15px}
        table{font-size:10px;table-layout:fixed}
        th,td{padding:5px 4px;word-break:break-word;overflow-wrap:anywhere}
        thead th{font-size:9px;letter-spacing:.03em}
        thead .grupo-lugar{font-size:11px;letter-spacing:.06em;padding:7px 4px}
        thead .sub-lugar{font-size:12px;letter-spacing:.05em;padding:7px 4px}
        thead .sub-lugar small{font-size:8px;letter-spacing:.09em;margin-top:1px}
        .col-n{width:26px;font-size:9px;padding:5px 2px}
        .col-cliente{font-size:10px}
        thead .th-cliente{font-size:12px;letter-spacing:.06em}
        .col-lugar{font-size:9px}
        .leyenda{font-size:9px;gap:8px}
        .pie{flex-direction:column;align-items:flex-start;gap:6px;margin-top:10px}
        .generado{text-align:left}
        .no-print{flex-direction:column;gap:8px;margin-top:16px}
        .no-print button{width:100%}
      }
      @media print{.no-print{display:none}body{padding:0;background:#fff}.reporte{max-width:none;padding:0;border-radius:0;box-shadow:none;min-height:260mm}.cabecera{padding-bottom:10px}}
    </style></head><body>
      <main id="reporte" class="reporte">
      <div class="fondo-logo" aria-hidden="true"><img src="${logoUrl}" alt=""></div>
      <header class="cabecera">
        <div class="logo-box"><img src="${logoUrl}" alt="Capricornio Detalles"></div>
        <div class="titulo">
          <p class="marca">Capricornio Detalles · JC</p>
          <h1>ENTREGAS DEPARTAMENTO DE LA PAZ</h1>
          <p class="fecha">${escH(fecha)}</p>
        </div>
        <div class="sello">REPORTE<br>OPERATIVO</div>
      </header>
      <div class="barra"></div>
      <div class="resumen">
        <div class="dato"><span>Total entregas</span><strong>${datosReporte.length}</strong></div>
        <div class="dato"><span>El Alto</span><strong>${totalElAlto}</strong></div>
        <div class="dato"><span>La Paz</span><strong>${totalLaPaz}</strong></div>
        ${hayZonaSur ? `<div class="dato"><span>Zona Sur</span><strong>${datosReporte.filter((r) => ciudadReporte(r) === 'zonasur').length}</strong></div>` : ''}
      </div>
      <table>
        <thead>
          <tr><th rowspan="2" class="col-n">N°</th><th rowspan="2" class="col-cliente th-cliente">BELLIT@S</th><th colspan="${hayZonaSur ? 3 : 2}" class="grupo-lugar">LUGAR DE ENTREGA</th></tr>
          <tr><th class="sub-lugar">EL ALTO<small id="texto-el-alto">${escH(subLugarElAlto)}</small></th><th class="sub-lugar">LA PAZ</th>${hayZonaSur ? '<th class="sub-lugar">PAQUETERÍA<small>ZONA SUR</small></th>' : ''}</tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>
      <div class="pie">
        <div class="leyenda">
          <span><i style="background:#bbf7d0"></i>Paquetería El Alto</span>
          <span><i style="background:#bfdbfe"></i>Paquetería La Paz</span>
          ${hayZonaSur ? '<span><i style="background:#bfdbfe"></i>Paquetería Zona Sur</span>' : ''}
          <span><i style="background:#fde047"></i>Deuda u observación</span>
        </div>
        <div class="generado">Documento generado automáticamente<br>Capricornio Detalles · JC</div>
      </div>
      </main>
      <div class="no-print">
        <button type="button" id="btn-imagen" class="btn-imagen">📲 Compartir / Descargar imagen</button>
        <button type="button" onclick="window.print()">Imprimir / Guardar PDF</button>
      </div>
    </body></html>`;
    setTextoElAltoReporte(subLugarElAlto);
    setReporte({
      titulo: 'Entregas Departamento de La Paz',
      nombreArchivo: 'entregas-la-paz-' + (fechaFiltro || hoyISO()) + '.png',
      html,
      editableElAlto: true
    });
  };

  const imprimirReporteInterior = async () => {
    await sincronizarParaReporte();
    const baseReporte = filtrados.filter((r) => !r.esPendienteLista && (r.tipo || (r.destino ? 'INT' : 'LP')) === 'INT');
    const extras = pendientesParaReporte('INT').filter((p) => !baseReporte.some((r) => mismoClienteReporte(r, p)));
    const datosReporte = [...baseReporte, ...extras];
    if (!datosReporte.length) {
      avisar('error', 'No hay entregas al interior para generar el reporte.');
      return;
    }
    const escH = (v) => String(v ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    const filas = datosReporte.map((r) => {
      const deudaFila = esDeuda(r) ? ' style="background:#fde047"' : '';
      return `<tr${deudaFila}>
      <td class="col-cliente"${deudaFila}>${escH(nombreCortoReporte(r.cliente_nombre))}${r.esPendienteLista ? ' <span style="font-size:9px;color:#b45309;font-weight:800">PEND.</span>' : ''}</td>
      <td class="col-destino"${deudaFila}><strong>${escH(r.destino || '—')}</strong>${r.esPendienteLista && r.lugarForzado ? `<div style="font-size:10px;font-weight:600;color:#0f766e">${escH(r.lugarForzado.lugar || '')}</div>` : ''}</td>
    </tr>`;
    }).join('');
    const fecha = fechaEnTexto(fechaFiltro || hoyISO());
    const destinosUnicos = [...new Set(datosReporte.map((r) => r.destino).filter(Boolean))].length;
    const totalEntregadas = datosReporte.filter((r) => r.estado === 'E').length;
    const totalPendientes = datosReporte.filter((r) => (r.estado || 'P') === 'P').length;
    const totalDeudas = datosReporte.filter((r) => esDeuda(r)).length;
    const logoUrl = window.location.origin + '/JC.jpeg';
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>ENTREGAS AL INTERIOR</title><style>
      @page{size:A4 portrait;margin:14mm 13mm}
      *{box-sizing:border-box}
      body{font-family:'Segoe UI',Arial,sans-serif;color:#1f2937;margin:0;padding:18px 22px;-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#eef2f7}
      .reporte{position:relative;overflow:hidden;max-width:980px;margin:0 auto;background:#fff;padding:26px 28px;border-radius:14px;box-shadow:0 10px 30px rgba(15,23,42,.08)}
      .fondo-logo{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0}
      .fondo-logo img{display:block;width:78%;max-width:680px;height:auto;opacity:.09;filter:grayscale(15%)}
      .reporte > *:not(.fondo-logo){position:relative;z-index:1}
      .cabecera{display:flex;align-items:center;gap:18px;padding-bottom:14px}
      .logo-box{width:88px;height:88px;border-radius:12px;border:1px solid #e5e7eb;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff;flex:0 0 auto}
      .logo-box img{display:block;max-width:100%;max-height:100%;width:auto;height:auto}
      .titulo{flex:1;text-align:center}
      .marca{margin:0 0 6px;font-size:10px;letter-spacing:.24em;color:#0d9488;font-weight:700;text-transform:uppercase}
      h1{margin:0;font-size:22px;letter-spacing:.04em;color:#111827;font-weight:800;text-transform:uppercase}
      .fecha{margin:7px 0 0;font-size:13px;color:#4b5563;font-weight:600}
      .sello{flex:0 0 auto;width:88px;text-align:center;font-size:9px;letter-spacing:.14em;color:#0d9488;font-weight:700;line-height:1.5;border:1px solid #99f6e4;border-radius:10px;padding:10px 6px;background:#f0fdfa}
      .barra{height:4px;background:linear-gradient(90deg,#111827 0%,#0d9488 45%,#14b8a6 100%);border-radius:999px;margin:0 0 16px}
      .resumen{display:flex;gap:10px;margin-bottom:16px}
      .dato{flex:1;border:1px solid #e5e7eb;border-radius:10px;background:#f9fafb;padding:10px 12px}
      .dato span{display:block;font-size:9px;letter-spacing:.12em;color:#6b7280;font-weight:700;text-transform:uppercase;margin-bottom:4px}
      .dato strong{font-size:19px;color:#111827}
      table{width:100%;border-collapse:collapse;font-size:13px}
      th,td{border:1px solid #d1d5db;padding:9px 10px;vertical-align:middle;text-align:left}
      thead th{background:#111827;color:#fff;font-size:11px;letter-spacing:.1em;text-transform:uppercase;font-weight:700}
      thead .th-dest{background:#0d9488;text-align:center}
      .col-cliente{font-weight:700;font-size:14px;width:60%}
      .col-destino{width:40%;text-align:center;color:#0f766e;font-size:14px;font-weight:700}
      thead{display:table-header-group}tr{page-break-inside:avoid}
      .pie{display:flex;justify-content:space-between;align-items:flex-end;gap:20px;margin-top:14px}
      .generado{font-size:9px;color:#9ca3af;text-align:right;line-height:1.4}
      .no-print{display:flex;justify-content:center;gap:10px;margin-top:22px}
      .no-print button{padding:10px 20px;font-size:13px;font-weight:700;cursor:pointer;border:0;border-radius:8px;background:#111827;color:#fff}
      .no-print button:disabled{opacity:.65;cursor:wait}
      .no-print .btn-imagen{background:#16a34a}
      @media screen and (max-width:640px){
        body{padding:8px}
        .reporte{padding:14px 12px;border-radius:10px}
        .fondo-logo img{width:92%;opacity:.07}
        .cabecera{flex-wrap:wrap;justify-content:center;gap:10px;text-align:center}
        .logo-box{width:60px;height:60px}
        .titulo{flex:1 1 100%;order:3}
        .sello{display:none}
        h1{font-size:16px;letter-spacing:.02em;line-height:1.25}
        .marca{font-size:8px;letter-spacing:.16em}
        .fecha{font-size:11px;margin-top:5px}
        .barra{height:3px;margin-bottom:12px}
        .resumen{flex-wrap:wrap;gap:6px;margin-bottom:12px}
        .dato{flex:1 1 calc(50% - 6px);padding:8px;border-radius:8px}
        .dato span{font-size:8px;letter-spacing:.08em}
        .dato strong{font-size:15px}
        table{font-size:11px;table-layout:fixed}
        th,td{padding:6px 5px;word-break:break-word;overflow-wrap:anywhere}
        thead th{font-size:9px;letter-spacing:.05em}
        .col-cliente{width:58%;font-size:11px}
        .col-destino{width:42%;font-size:11px}
        .pie{flex-direction:column;align-items:flex-start;gap:6px;margin-top:10px}
        .generado{text-align:left}
        .no-print{flex-direction:column;gap:8px;margin-top:16px}
        .no-print button{width:100%}
      }
      @media print{.no-print{display:none}body{padding:0;background:#fff}.reporte{max-width:none;padding:0;border-radius:0;box-shadow:none;min-height:260mm}.cabecera{padding-bottom:10px}}
    </style></head><body>
      <main id="reporte" class="reporte">
      <div class="fondo-logo" aria-hidden="true"><img src="${logoUrl}" alt=""></div>
      <header class="cabecera">
        <div class="logo-box"><img src="${logoUrl}" alt="Capricornio Detalles"></div>
        <div class="titulo">
          <p class="marca">Capricornio Detalles · JC</p>
          <h1>ENTREGAS AL INTERIOR</h1>
          <p class="fecha">${escH(fecha)}</p>
        </div>
        <div class="sello">REPORTE<br>INTERIOR</div>
      </header>
      <div class="barra"></div>
      <div class="resumen">
        <div class="dato"><span>Total entregas</span><strong>${datosReporte.length}</strong></div>
        <div class="dato"><span>Ciudades</span><strong>${destinosUnicos}</strong></div>
        <div class="dato"><span>Pendientes</span><strong>${totalPendientes}</strong></div>
        <div class="dato"><span>Deudas</span><strong>${totalDeudas}</strong></div>
        <div class="dato"><span>Entregadas</span><strong>${totalEntregadas}</strong></div>
      </div>
      <table>
        <thead>
          <tr>
            <th>BELLIT@S (CLIENTE)</th>
            <th class="th-dest">DESTINO</th>
          </tr>
        </thead>
        <tbody>${filas}</tbody>
      </table>
      <div class="pie">
        <div style="font-size:10px;color:#6b7280 ">Capricornio Detalles · Envíos y entregas a nivel nacional<span style="display:inline-flex;align-items:center;gap:6px;margin-left:14px"><i style="display:inline-block;width:16px;height:11px;border:1px solid #9ca3af;border-radius:2px;background:#fde047"></i>Deuda</span></div>
        <div class="generado">Documento generado automáticamente<br>Capricornio Detalles · JC</div>
      </div>
      </main>
      <div class="no-print">
        <button type="button" id="btn-imagen" class="btn-imagen">📲 Compartir / Descargar imagen</button>
        <button type="button" onclick="window.print()">Imprimir / Guardar PDF</button>
      </div>
    </body></html>`;
    setTextoElAltoReporte('');
    setReporte({
      titulo: 'Entregas al Interior',
      nombreArchivo: 'entregas-interior-' + (fechaFiltro || hoyISO()) + '.png',
      html,
      editableElAlto: false
    });
  };

  // ===== Visor de reportes dentro de la app (funciona también en celular) =====
  const cerrarReporte = () => {
    if (generandoImagenReporte) return;
    setReporte(null);
  };

  // Edita en vivo el texto que aparece debajo del título "EL ALTO" en el reporte.
  const cambiarTextoElAlto = (valor) => {
    setTextoElAltoReporte(valor);
    const doc = reporteIframeRef.current?.contentDocument;
    const nodo = doc?.getElementById('texto-el-alto');
    if (nodo) nodo.textContent = valor;
  };

  const imprimirReporteActual = () => {
    const iframe = reporteIframeRef.current;
    try {
      if (iframe && iframe.contentWindow) {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
        return;
      }
    } catch { /* usar aviso */ }
    avisar('error', 'No se pudo abrir la impresión. Usa "Compartir / Descargar".');
  };

  const compartirReporteActual = async () => {
    const iframe = reporteIframeRef.current;
    if (!reporte || !iframe || !iframe.contentDocument) return;
    setGenerandoImagenReporte(true);
    try {
      const doc = iframe.contentDocument;
      const nodo = doc.getElementById('reporte');
      if (!nodo) throw new Error('No se encontró el reporte.');
      await Promise.all(Array.from(doc.images).map((img) => {
        if (img.complete) return Promise.resolve();
        return new Promise((resolver) => {
          img.onload = resolver;
          img.onerror = resolver;
        });
      }));
      const canvas = await html2canvas(nodo, {
        scale: 2,
        backgroundColor: '#ffffff',
        useCORS: true,
        logging: false
      });
      const blob = await new Promise((resolver, rechazar) => {
        canvas.toBlob((b) => b ? resolver(b) : rechazar(new Error('No se pudo crear la imagen.')), 'image/png', 1);
      });
      const archivo = new File([blob], reporte.nombreArchivo, { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
        try {
          await navigator.share({
            files: [archivo],
            title: reporte.titulo,
            text: 'Reporte de ' + reporte.titulo
          });
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') return;
        }
      }
      const url = URL.createObjectURL(blob);
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = reporte.nombreArchivo;
      enlace.style.display = 'none';
      document.body.appendChild(enlace);
      enlace.click();
      enlace.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (err) {
      avisar('error', 'No se pudo generar la imagen: ' + err.message);
    } finally {
      setGenerandoImagenReporte(false);
    }
  };

  if (faltaTabla) {
    return (
      <div className="card">
        <h2>🚚 Registro de Entregas</h2>
        <p className="error">
          Falta crear la tabla <strong>registro_entregas</strong> en Supabase.
        </p>
        <p className="hint">
          Ejecuta el archivo <strong>auth-supabase/REGISTRO_ENTREGAS.sql</strong> en el SQL Editor de Supabase y recarga la página.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="card">
        <h2>🚚 Registro de Entregas</h2>
        <p className="hint">
          Crea entregas para La Paz o el interior del país, o filtra el listado existente por fecha, estado y lugar.
        </p>

        <div className="btn-grupo-entregas" style={{ marginTop: 10, marginBottom: 16 }}>
          <button
            type="button"
            className="btn-modo-entrega lp-inactivo"
            onClick={() => abrirFormulario('LP')}
          >
            <span className="btn-ico">🏙️</span>
            <span className="btn-txt">
              <strong>Registrar Entregas</strong>
              <small>La Paz y El Alto</small>
            </span>
          </button>
          <button
            type="button"
            className="btn-modo-entrega int-inactivo"
            onClick={() => abrirFormulario('INT')}
          >
            <span className="btn-ico">🌎</span>
            <span className="btn-txt">
              <strong>Entregas Interior</strong>
              <small>Departamentos de Bolivia</small>
            </span>
          </button>
          <button
            type="button"
            className="btn-modo-entrega msg-inactivo"
            onClick={abrirMensajeCapri}
          >
            <span className="btn-ico">💬</span>
            <span className="btn-txt">
              <strong>Mensaje Capri</strong>
              <small>Aviso de agenda por WhatsApp</small>
            </span>
          </button>
          <button
            type="button"
            className="btn-modo-entrega pend-inactivo"
            onClick={() => { setPendienteEditarId(''); setMostrarPendientes(true); }}
          >
            <span className="btn-ico">📌</span>
            <span className="btn-txt">
              <strong>PENDIENTES</strong>
              <small>Clientes con entregas pendientes y deudas</small>
            </span>
          </button>
        </div>

        <div className="fecha-entrega-bloque" style={{ width: '100%', maxWidth: 420, margin: '10px 0 16px' }}>
          <label style={{ display: 'block', fontSize: 14, fontWeight: 800, color: '#0f172a', marginBottom: 6 }}>
            📅 Fecha de entrega
          </label>
          <div className="fecha-entrega-fila">
            <input
              type="date"
              value={fechaFiltro}
              onChange={(e) => setFechaFiltro(e.target.value)}
              style={{ minHeight: 44 }}
            />
            <button
              type="button"
              className="btn-secundario"
              onClick={() => setFechaFiltro(hoyISO())}
              title="Seleccionar la fecha de hoy"
              style={{ minHeight: 44, padding: '0 14px', whiteSpace: 'nowrap', fontSize: 13, fontWeight: 600 }}
            >
              ⚡ Hoy
            </button>
            {fechaFiltro && (
              <button
                type="button"
                className="btn-secundario"
                onClick={() => setFechaFiltro('')}
                title="Limpiar fecha"
                style={{ minHeight: 44, padding: '0 12px', fontSize: 13, color: '#ef4444' }}
              >
                ✕ Limpiar
              </button>
            )}
          </div>
        </div>

        {!fechaFiltro ? (
          <div style={{
            background: '#f8fafc',
            border: '1px dashed #cbd5e1',
            borderRadius: 8,
            padding: '16px 20px',
            color: '#475569',
            fontSize: 14,
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}>
            <span style={{ fontSize: 20 }}>👉</span>
            <span>Selecciona una <strong>fecha de entrega</strong> para ver los filtros y el listado de pedidos. Los pendientes con lugar de entrega asignado también aparecen en el listado.</span>
          </div>
        ) : (
          <>
            <form className="filtros-entregas-grid" onSubmit={(e) => e.preventDefault()}>
              <div>
                <label>Tipo de entrega</label>
                <select value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)}>
                  <option value="LP">🏙️ Entregas La Paz</option>
                  <option value="INT">🌎 Entregas Interior</option>
                  <option value="">Todas (La Paz e Interior)</option>
                </select>
              </div>
              <div>
                <label>🔍 Buscar cliente o lugar</label>
                <input
                  type="search"
                  placeholder="Ej: Juan, 77712345 o Terminal"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                />
              </div>
              <div>
                <label>Estado</label>
                <select value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)}>
                  <option value="">Todos</option>
                  <option value="P">⏳ Pendientes</option>
                  <option value="D">💳 Deudas</option>
                  <option value="E">✅ Entregadas</option>
                </select>
              </div>
            </form>

            <div className="resumen-analisis">
              <div className="resumen-item"><span>Total listado</span><strong>{total}</strong></div>
              <div className="resumen-item"><span>Pendientes</span><strong>{pendientes}</strong></div>
              <div className="resumen-item"><span>Deudas</span><strong>{deudas}</strong></div>
              <div className="resumen-item"><span>Entregadas</span><strong>{entregadas}</strong></div>
            </div>
          </>
        )}
      </div>

      {mostrarFormulario && (
        <div className="modal-fondo" onClick={() => { cancelar(); setMostrarFormulario(false); }}>
          <div className="modal-entrega" onClick={(e) => e.stopPropagation()}>
            <div className="modal-entrega-cabecera">
              <div>
                <h2>
                  {form.id
                    ? (form.tipo === 'INT' ? '✏️ Editar Entrega al Interior' : '✏️ Editar Entrega')
                    : (form.tipo === 'INT' ? '🌎 Nueva Entrega al Interior' : '🏙️ Registrar Entrega La Paz')}
                </h2>
                <p className="sub">
                  {form.tipo === 'INT'
                    ? 'Registro de despacho y entrega a otros departamentos de Bolivia'
                    : 'Registro de entrega local para La Paz y El Alto'}
                </p>
              </div>
              <button
                type="button"
                className="modal-entrega-cerrar"
                onClick={() => { cancelar(); setMostrarFormulario(false); }}
                title="Cerrar ventana"
              >
                ✕
              </button>
            </div>

            <div className="modal-entrega-cuerpo">
              <form onSubmit={guardar}>
                <div className="grid2">
                  <div>
                    <label>Cliente registrado</label>
                    <input
                      list="clientes-registrados"
                      placeholder="Buscar por nombre o celular..."
                      value={clienteTexto}
                      onChange={cambiarClienteTexto}
                      autoComplete="off"
                    />
                    <datalist id="clientes-registrados">
                      {clientesOrdenados.map((c) => (
                        <option key={c.id} value={textoCliente(c)} />
                      ))}
                    </datalist>
                    <small className="hint">Escribe nombre o celular y elige de la lista.</small>
                  </div>
                  <div>
                    <label>Nombre del cliente *</label>
                    <input
                      name="cliente_nombre"
                      placeholder="Ej: Juan Pérez"
                      value={form.cliente_nombre}
                      onChange={cambiar}
                      required
                    />
                  </div>
                  <div>
                    <label>Celular</label>
                    <input
                      name="cliente_celular"
                      placeholder="Ej: 77712345"
                      value={form.cliente_celular}
                      onChange={cambiar}
                    />
                  </div>
                  {form.tipo === 'INT' ? (
                    <div>
                      <label>Destino (Ciudad) *</label>
                      <input
                        name="destino"
                        list="destinos-interior"
                        placeholder="Elige o escribe la ciudad de destino"
                        value={form.destino}
                        onChange={cambiar}
                        required
                        autoFocus
                      />
                      <datalist id="destinos-interior">
                        {destinosLista.map((destino) => (
                          <option key={destino} value={destino} />
                        ))}
                      </datalist>
                      <small className="hint">Selecciona una ciudad de la lista o escribe una nueva.</small>
                    </div>
                  ) : (
                    <div>
                      <label>Lugar donde recogerá *</label>
                      <select name="lugar_entrega_id" value={form.lugar_entrega_id} onChange={cambiar} required>
                        <option value="">— Selecciona un lugar del listado —</option>
                        {lugares.map((l) => (
                          <option key={l.id} value={l.id}>{textoLugar(l)}</option>
                        ))}
                      </select>
                      {lugares.length === 0 && (
                        <small className="hint">
                          No hay lugares registrados. Agrégalos en Configuración → Lugares de Entrega.
                        </small>
                      )}
                    </div>
                  )}
                  <div className="full">
                    <label>Lugar donde se encuentra el pedido *</label>
                    <input
                      name="lugar_texto"
                      placeholder={buscandoUbicacion ? 'Buscando ubicación del producto...' : 'Se completa al seleccionar el cliente'}
                      value={form.lugar_texto}
                      onChange={cambiar}
                      required
                    />
                    <small className="hint">
                      {buscandoUbicacion
                        ? 'Buscando la ubicación del producto del cliente...'
                        : 'Se completa automáticamente con la ubicación del producto al seleccionar el cliente.'}
                    </small>
                  </div>
                  <div>
                    <label>Fecha de entrega</label>
                    <input
                      type="date"
                      name="fecha_entrega"
                      value={form.fecha_entrega}
                      onChange={cambiar}
                      required
                    />
                  </div>
                  <div>
                    <label>Estado</label>
                    <select name="estado" value={form.estado} onChange={cambiar}>
                      <option value="P">⏳ Pendiente</option>
                      <option value="D">💳 Deuda</option>
                      <option value="E">✅ Entregado</option>
                    </select>
                  </div>
                  <div className="full">
                    <label>Observación / detalle del pedido</label>
                    <input
                      name="observacion"
                      placeholder="Ej: 2 prendas, llamar antes de entregar"
                      value={form.observacion}
                      onChange={cambiar}
                    />
                  </div>
                </div>

                <div className="form-acciones-responsive" style={{ marginTop: 18 }}>
                  <button
                    type="submit"
                    className={`btn-submit-entrega ${form.id ? 'btn-submit-edit' : (form.tipo === 'INT' ? 'btn-submit-int' : 'btn-submit-lp')}`}
                    disabled={guardando}
                  >
                    {guardando
                      ? 'Guardando...'
                      : (form.id
                        ? '💾 Guardar cambios'
                        : (form.tipo === 'INT' ? '🌎 Guardar Entrega Interior' : '➕ Guardar Entrega'))}
                  </button>
                  <button
                    type="button"
                    className="btn-cancelar"
                    onClick={() => { cancelar(); setMostrarFormulario(false); }}
                    disabled={guardando}
                  >
                    ✕ Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {mostrarPendientes && (
        <Pendientes
          avisar={avisar}
          editarId={pendienteEditarId}
          onCerrar={() => {
            setMostrarPendientes(false);
            setPendienteEditarId('');
            setVersionPendientes((v) => v + 1);
          }}
        />
      )}

      {reporte && (
        <div className="reporte-overlay" role="dialog" aria-modal="true" aria-label={reporte.titulo}>
          <div className="reporte-ventana">
            <div className="reporte-barra">
              <strong>📄 {reporte.titulo}</strong>
              <div className="reporte-barra-botones">
                <button
                  type="button"
                  className="reporte-btn reporte-btn-compartir"
                  onClick={compartirReporteActual}
                  disabled={generandoImagenReporte}
                >
                  {generandoImagenReporte ? '⏳ Generando...' : '📲 Compartir / Descargar'}
                </button>
                <button
                  type="button"
                  className="reporte-btn reporte-btn-imprimir"
                  onClick={imprimirReporteActual}
                >
                  🖨️ Imprimir / PDF
                </button>
                <button
                  type="button"
                  className="reporte-btn reporte-btn-cerrar"
                  onClick={cerrarReporte}
                  disabled={generandoImagenReporte}
                >
                  ✕ Cerrar
                </button>
              </div>
            </div>
            {reporte.editableElAlto && (
              <div className="reporte-editor">
                <label htmlFor="reporte-texto-elalto">✏️ Texto debajo de EL ALTO:</label>
                <input
                  id="reporte-texto-elalto"
                  type="text"
                  value={textoElAltoReporte}
                  onChange={(e) => cambiarTextoElAlto(e.target.value)}
                  maxLength={30}
                  placeholder="Ej: INFOCAL"
                />
              </div>
            )}
            <iframe
              ref={reporteIframeRef}
              className="reporte-iframe"
              title={reporte.titulo}
              srcDoc={reporte.html}
            />
          </div>
        </div>
      )}

      {mostrarMensaje && (
        <div className="modal-fondo" onClick={() => { if (!enviandoMensaje) setMostrarMensaje(false); }}>
          <div className="modal-entrega modal-mensaje-capri" onClick={(e) => e.stopPropagation()}>
            <div className="modal-entrega-cabecera">
              <div>
                <h2>💬 Mensaje Capri</h2>
                <p className="sub">Aviso de agenda de entregas para enviar por WhatsApp</p>
              </div>
              <button
                type="button"
                className="modal-entrega-cerrar"
                onClick={() => setMostrarMensaje(false)}
                disabled={enviandoMensaje}
                title="Cerrar ventana"
              >
                ✕
              </button>
            </div>

            <div className="modal-entrega-cuerpo">
              <div className="mensaje-destino">
                <span className="destino-ico">📲</span>
                <div>
                  <strong>Enviar al celular {CELULAR_CAPRI}</strong>
                  <small>WhatsApp · Capricornio Detalles</small>
                </div>
              </div>

              <div className="grid-mensaje">
                <div>
                  <label>📅 Fecha de la agenda</label>
                  <input
                    type="date"
                    value={fechaMensaje}
                    onChange={(e) => cambiarFechaMensaje(e.target.value)}
                  />
                  <small className="hint">La fecha se actualiza dentro del mensaje.</small>
                </div>
                <div>
                  <label>🖼️ Imagen que acompañará el mensaje</label>
                  <label className={`subir-imagen${preparandoImagen ? ' cargando' : ''}`}>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={cargarImagenMensaje}
                      disabled={preparandoImagen}
                    />
                    <span>
                      {preparandoImagen
                        ? '⏳ Procesando imagen...'
                        : (imagenMensaje ? '🔄 Cambiar imagen' : '➕ Subir imagen')}
                    </span>
                  </label>
                  {!imagenMensaje && (
                    <small className="hint">Opcional: sin imagen se enviará solo el texto.</small>
                  )}
                </div>

                {imagenMensaje && (
                  <div className="vista-imagen-mensaje">
                    <img src={imagenMensaje.url} alt="Imagen del mensaje" />
                    <div className="vista-imagen-datos">
                      <span>{imagenMensaje.nombre}</span>
                      <button type="button" className="quitar-imagen" onClick={quitarImagenMensaje}>
                        ✕ Quitar imagen
                      </button>
                    </div>
                  </div>
                )}

                <div className="full">
                  <label>💬 Mensaje</label>
                  <textarea
                    rows={13}
                    value={mensajeTexto}
                    onChange={(e) => setMensajeTexto(e.target.value)}
                  />
                  <small className="hint">Puedes editar el texto antes de enviarlo.</small>
                </div>
              </div>

              <div className="form-acciones-responsive">
                <button
                  type="button"
                  className="btn-enviar-wsp"
                  onClick={enviarMensajeCapri}
                  disabled={enviandoMensaje || preparandoImagen}
                >
                  {enviandoMensaje ? '⏳ Preparando envío...' : '📲 Enviar por WhatsApp'}
                </button>
                {imagenMensaje && (
                  <button
                    type="button"
                    className="btn-cancelar"
                    onClick={descargarImagenMensaje}
                    disabled={enviandoMensaje}
                  >
                    ⬇️ Descargar imagen
                  </button>
                )}
                <button
                  type="button"
                  className="btn-cancelar"
                  onClick={() => setMostrarMensaje(false)}
                  disabled={enviandoMensaje}
                >
                  ✕ Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {fechaFiltro && (
        <div className="card">
          <h2>📋 Listado de entregas ({filtrados.length})</h2>
          <div className="btn-grupo-reportes">
            <button type="button" className="btn-reporte btn-reporte-lapaz" onClick={imprimirReporte}>
              📄 Reporte Entregas La Paz / El Alto
            </button>
            <button type="button" className="btn-reporte btn-reporte-interior" onClick={imprimirReporteInterior}>
              🌎 Reporte Entregas al Interior
            </button>
          </div>

          {conteoPorLugar.length > 0 && (
            <div className="conteo-lugares">
              <div className="conteo-lugares-titulo">
                📍 Entregas por punto de entrega
                <small>Según los filtros aplicados</small>
              </div>
              <div className="conteo-lugares-grid">
                {conteoPorLugar.map((c) => (
                  <div
                    key={c.clave}
                    className="conteo-lugar"
                    style={{ background: c.color.fondo, borderColor: c.color.borde }}
                    title={c.detalle || c.nombre}
                  >
                    <div className="conteo-lugar-info">
                      <span className="conteo-lugar-nombre" style={{ color: c.color.texto }}>
                        {c.nombre}
                      </span>
                      {c.ciudad && (
                        <small className="conteo-lugar-ciudad" style={{ color: c.color.texto }}>
                          {c.ciudad}
                        </small>
                      )}
                    </div>
                    <strong className="conteo-lugar-num" style={{ background: c.color.solido }}>
                      {c.cantidad}
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="leyenda-colores-entregas">
            <span><i className="naranja" />Naranja = deuda u observación</span>
            <span className="leyenda-colores-nota">Cada fila usa el color de su punto de entrega.</span>
          </div>
          {cargando ? (
            <p className="empty">Cargando entregas...</p>
          ) : filtrados.length === 0 ? (
            <p className="empty">No hay entregas para los filtros seleccionados.</p>
          ) : (
            <div className="tabla">
              <table>
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Cliente</th>
                    <th>Celular</th>
                    <th>Lugar donde recogerá</th>
                    <th>Lugar del pedido</th>
                    <th>Destino</th>
                    <th>Estado</th>
                    <th>Observación</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {paginados.map((r) => (
                    <tr
                      key={r.id}
                      style={{
                        background: colorFila(r).fondo,
                        borderLeft: '5px solid ' + colorFila(r).solido
                      }}
                    >
                      <td data-label="Fecha">
                        {r.esPendienteLista
                          ? (fechaFiltro || r.fecha_entrega || '—')
                          : (r.fecha_entrega || '—')}
                      </td>
                      <td data-label="Cliente">
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span>{r.cliente_nombre}</span>
                          {r.esPendienteLista && (
                            <span style={{ fontSize: 10, background: '#fef3c7', color: '#b45309', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                              PEND.
                            </span>
                          )}
                          {(r.tipo === 'INT' || r.destino) && (
                            <span style={{ fontSize: 10, background: '#ccfbf1', color: '#0f766e', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                              INTERIOR
                            </span>
                          )}
                          {esDeuda(r) && (
                            <span style={{ fontSize: 10, background: '#ffedd5', color: '#9a3412', padding: '1px 6px', borderRadius: 4, fontWeight: 700 }}>
                              DEUDA
                            </span>
                          )}
                        </div>
                      </td>
                      <td data-label="Celular">{r.cliente_celular || '—'}</td>
                      <td data-label="Lugar donde recogerá">{textoRecogida(r) || (r.tipo === 'INT' ? '—' : '—')}</td>
                      <td data-label="Lugar del pedido">{r.lugar_texto}</td>
                      <td data-label="Destino">{r.destino ? <strong>{r.destino}</strong> : '—'}</td>
                      <td data-label="Estado">
                        <span style={{ fontWeight: r.estado === 'D' ? 800 : 600, color: r.estado === 'D' ? '#9a3412' : undefined }}>
                          {textoEstado(r.estado)}
                        </span>
                      </td>
                      <td data-label="Observación">{r.observacion || '—'}</td>
                      <td data-label="Acciones" className="actions">
                        {r.esPendienteLista ? (
                          <>
                            {r.estado !== 'E' && (
                              <button className="btn-lila" onClick={() => entregarPendiente(r)}>Entregar</button>
                            )}
                            <button className="btn-edit" onClick={() => editarPendiente(r)} title="Editar en PENDIENTES">Editar</button>
                          </>
                        ) : (
                          <>
                            {r.estado !== 'E' && (
                              <button className="btn-lila" onClick={() => entregar(r)}>Entregar</button>
                            )}
                            <button className="btn-edit" onClick={() => editar(r)}>Editar</button>
                            <button className="btn-del" onClick={() => eliminar(r)}>Eliminar</button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Paginacion total={filtrados.length} pagina={pagina} setPagina={setPagina} porPagina={POR_PAGINA} />
        </div>
      )}
    </>
  );
}
