import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api.js';
import {
  CLAVE_PENDIENTES_LS,
  ESTADOS_PENDIENTES,
  PENDIENTES_INICIALES,
  UBICACIONES_PENDIENTES,
  etiquetaEstado,
  guardarPendientesGuardados,
  sincronizarPendientesCloud
} from '../data/pendientes.js';

const CLAVE_LS = CLAVE_PENDIENTES_LS;

const normalizar = (s) => String(s || '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

const normalizarCelular = (v) => String(v || '').replace(/\D/g, '').slice(-8);

// Números de ticket de una dinámica (acepta listas "1, 2, 3" y rangos "10-15").
const ticketsDeDinamica = (d) => {
  if (!d) return [];
  const salida = [];
  const agregar = (n) => salida.push(String(n).padStart(3, '0'));
  if (d.n_ticket && String(d.n_ticket).trim()) {
    String(d.n_ticket).split(/[,;\s]+/).map((t) => t.trim()).filter(Boolean).forEach((p) => {
      if (p.includes('-')) {
        const [a, b] = p.split('-');
        const ini = parseInt(a, 10);
        const fin = parseInt(b, 10);
        if (!Number.isNaN(ini) && !Number.isNaN(fin) && fin >= ini && fin - ini <= 10000) {
          for (let n = ini; n <= fin; n++) agregar(n);
          return;
        }
      }
      const num = parseInt(p, 10);
      salida.push(Number.isNaN(num) ? p : String(num).padStart(3, '0'));
    });
    return salida;
  }
  const tieneRango = d.numero_desde !== null && d.numero_desde !== undefined && d.numero_desde !== ''
    && d.numero_hasta !== null && d.numero_hasta !== undefined && d.numero_hasta !== '';
  if (tieneRango) {
    const ini = Number(d.numero_desde);
    const fin = Number(d.numero_hasta);
    if (!Number.isNaN(ini) && !Number.isNaN(fin) && fin >= ini && fin - ini <= 10000) {
      for (let n = ini; n <= fin; n++) agregar(n);
    }
  }
  return salida;
};

const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

// Acepta fechas ISO (2026-11-12) o dd/mm/yyyy (12/11/2026)
const parsearFecha = (txt) => {
  const s = String(txt || '').trim();
  if (!s) return null;
  let y, m, d;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
    [y, m, d] = s.slice(0, 10).split('-').map(Number);
  } else {
    const p = s.split('/').map(Number);
    if (p.length !== 3 || p.some(Number.isNaN)) return null;
    [d, m, y] = p;
  }
  if (!y || !m || !d) return null;
  return { y, m, d };
};

const fechaCorta = (txt) => {
  const f = parsearFecha(txt);
  if (!f) return String(txt || '');
  return `${f.d} ${MESES_CORTOS[f.m - 1] || f.m} ${f.y}`;
};

const aISO = (txt) => {
  const f = parsearFecha(txt);
  if (!f) return '';
  return `${f.y}-${String(f.m).padStart(2, '0')}-${String(f.d).padStart(2, '0')}`;
};

const formatoBs = (n) => 'Bs ' + Number(n || 0).toLocaleString('es-BO');

// Pagos de un pendiente ordenados: primero los que no tienen fecha, luego por fecha ascendente.
const movimientosOrdenados = (x) => (x.movimientos || [])
  .map((m, i) => ({ ...m, _orden: i }))
  .sort((a, b) => {
    const fa = parsearFecha(a.fecha);
    const fb = parsearFecha(b.fecha);
    if (!fa && !fb) return a._orden - b._orden;
    if (!fa) return -1;
    if (!fb) return 1;
    const da = `${fa.y}${String(fa.m).padStart(2, '0')}${String(fa.d).padStart(2, '0')}`;
    const db = `${fb.y}${String(fb.m).padStart(2, '0')}${String(fb.d).padStart(2, '0')}`;
    return da.localeCompare(db) || a._orden - b._orden;
  });

// Convierte el monto del pago en número (acepta 33, "33", "PAGO 100", "pago 140", etc.)
const montoNumerico = (valor) => {
  if (typeof valor === 'number') return Number.isFinite(valor) ? valor : 0;
  const s = String(valor ?? '').replace(',', '.');
  const m = s.match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : 0;
};

const esMontoNumerico = (valor) => {
  const s = String(valor ?? '').trim().replace(',', '.');
  return s !== '' && /^-?\d+(\.\d+)?$/.test(s);
};

const montoATexto = (valor) => {
  if (typeof valor === 'number' && Number.isFinite(valor)) return String(valor);
  const s = String(valor ?? '').trim().replace(',', '.');
  return esMontoNumerico(s) ? s : '';
};

// Sumatoria de la columna "Deuda / Monto" de un cliente:
// con pagos/movimientos suma cada monto (respetando negativos); sin movimientos usa su deuda.
const sumatoriaDeudaMonto = (x) => {
  const movs = Array.isArray(x.movimientos) ? x.movimientos : [];
  if (movs.length) return movs.reduce((acc, m) => acc + montoNumerico(m.valor), 0);
  return Number(x.deuda) || 0;
};

const claseUbicacion = (u) => {
  const n = normalizar(u);
  if (n.includes('bolsa') && n.includes('amarill')) return 'ub-amarilla';
  if (n.includes('bolsa') && n.includes('azul')) return 'ub-azul';
  if (n.includes('maletin')) return 'ub-maletin';
  if (n.includes('bici')) return 'ub-bici';
  return 'ub-otro';
};

const COLOR_DEUDA = { fondo: '#fed7aa', solido: '#ea580c' };      // naranja
const COLOR_MORADO = { fondo: '#ede9fe', solido: '#7c3aed' };     // línea morada
const COLOR_VERDE = { fondo: '#dcfce7', solido: '#16a34a' };      // línea verde
const COLOR_AZUL = { fondo: '#dbeafe', solido: '#2563eb' };       // línea azul
const COLOR_AMARILLO = { fondo: '#fef9c3', solido: '#eab308' };   // línea amarilla

// Color de la fila de un pendiente:
// - Estado "Con deuda" (D) => toda la fila naranja.
// - Según el lugar de entrega: Teleférico Morado (morado), Paquetería El Alto (verde),
//   Paquetería La Paz (azul), Paquetería Zona Sur (amarillo).
const colorFilaPendiente = (x, lugares) => {
  if (String(x.estado || '').toUpperCase() === 'D') return COLOR_DEUDA;
  const nombre = String(x.lugarEntrega || '').trim();
  if (!nombre) return null;
  const l = (x.lugarEntregaId !== undefined && x.lugarEntregaId !== '' && x.lugarEntregaId !== null
    && (lugares || []).find((y) => String(y.id) === String(x.lugarEntregaId)))
    || (lugares || []).find((y) => normalizar(y.lugar) === normalizar(nombre));
  const texto = normalizar([nombre, l?.ciudad, l?.detalle].filter(Boolean).join(' '));
  if (!texto) return null;
  if (texto.includes('morado')) return COLOR_MORADO;
  if (texto.includes('paqueteria')) {
    if (texto.includes('zona sur')) return COLOR_AMARILLO;
    if (texto.includes('el alto')) return COLOR_VERDE;
    if (texto.includes('la paz')) return COLOR_AZUL;
  }
  return null;
};

const completar = (x, i) => ({
  codigo: '',
  descripcion: '',
  detalle: [],
  fechas: [],
  movimientos: [],
  fechaCompra: '',
  lugarEntrega: '',
  lugarEntregaId: '',
  estado: 'P',
  deuda: null,
  ...x,
  id: x.id ?? (i + 1),
  nro: x.nro ?? x.id ?? (i + 1)
});

const INICIALES = PENDIENTES_INICIALES.map(completar);

const leerGuardados = () => {
  try {
    const raw = localStorage.getItem(CLAVE_LS);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (Array.isArray(data) && data.every((x) => x && typeof x === 'object' && 'nombre' in x)) {
      return data.map(completar);
    }
  } catch { /* datos corruptos: usar los iniciales */ }
  return null;
};

const formVacio = {
  nombre: '',
  celular: '',
  ubicacion: 'Bolsa Amarilla',
  lugarEntrega: '',
  lugarEntregaId: '',
  estado: 'P',
  deuda: '',
  fechaCompra: '',
  descripcion: '',
  movimientos: []
};

export default function Pendientes({ onCerrar, avisar, editarId }) {
  const [lista, setLista] = useState(() => leerGuardados() || INICIALES);
  const [busqueda, setBusqueda] = useState('');
  const [filtroUbicacion, setFiltroUbicacion] = useState('');
  const [soloDeuda, setSoloDeuda] = useState(false);
  const [vista, setVista] = useState('P');
  const [mostrarForm, setMostrarForm] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(formVacio);
  const [lugares, setLugares] = useState([]);
  const [lugaresListos, setLugaresListos] = useState(false);
  const [dinamicas, setDinamicas] = useState([]);
  const [nubeLista, setNubeLista] = useState(false);
  const omitirGuardadoRef = useRef(false);
  const edicionInicialAbierta = useRef(false);

  // Trae la lista de pendientes desde la nube para que el celular y la web
  // muestren los mismos clientes, lugares de entrega, pagos y estados.
  useEffect(() => {
    let activo = true;
    sincronizarPendientesCloud().then((res) => {
      if (!activo) return;
      if (res && res.origen === 'nube') {
        omitirGuardadoRef.current = true;
        setLista(res.lista.map(completar));
      }
      setNubeLista(true);
    });
    return () => { activo = false; };
  }, []);

  // Mientras el modal PENDIENTES está abierto, revisa la nube para reflejar
  // cambios hechos desde otra computadora o celular.
  useEffect(() => {
    if (!nubeLista) return;
    let activo = true;
    const sincronizar = async () => {
      const res = await sincronizarPendientesCloud();
      if (!activo || !res || res.origen !== 'nube') return;
      omitirGuardadoRef.current = true;
      setLista(res.lista.map(completar));
    };
    const id = setInterval(sincronizar, 12000);
    const alVolver = () => {
      if (document.visibilityState === 'visible') sincronizar();
    };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      activo = false;
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [nubeLista]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lugares de entrega registrados en Configuración → Lugares de Entrega (tabla lugares_entrega).
  useEffect(() => {
    let activo = true;
    api.get('/api/entregas')
      .then((r) => {
        if (!activo) return;
        const vistos = new Set();
        const opciones = [];
        (r.entregas || []).forEach((l, idx) => {
          const nombre = String(l.lugar || '').trim();
          if (!nombre) return;
          const clave = l.id !== undefined && l.id !== null ? 'id:' + l.id : 'idx:' + idx;
          if (vistos.has(clave)) return;
          vistos.add(clave);
          opciones.push({
            id: l.id ?? ('x' + idx),
            lugar: nombre,
            ciudad: String(l.ciudad || '').trim(),
            detalle: String(l.detalle || '').trim()
          });
        });
        opciones.sort((a, b) => a.lugar.localeCompare(b.lugar, 'es') || a.ciudad.localeCompare(b.ciudad, 'es'));
        setLugares(opciones);
        setLugaresListos(true);
      })
      .catch(() => { /* sin lugares registrados: se muestran los ya guardados */ setLugaresListos(true); });
    return () => { activo = false; };
  }, []);

  // Dinámicas: se usan para mostrar en "Descripción / detalle" los tickets del cliente
  // que siguen en estado Pendiente (no entregados).
  useEffect(() => {
    let activo = true;
    const cargarDinamicas = async () => {
      try {
        let locales = {};
        try { locales = JSON.parse(localStorage.getItem('dinamicas_tickets_entregados') || '{}') || {}; } catch { locales = {}; }
        const sync = await api.post('/api/dinamicas/sync-estados', { locales }).catch(() => null);
        const r = await api.get('/api/dinamicas');
        const cloud = { ...(sync?.estados || {}), ...(r.cloudEstados || {}) };
        const datos = (r.dinamicas || []).map((d) => {
          const id = String(d.id);
          const estadoDb = d.ticket_entregado;
          let estado = 'Pendiente';
          if (cloud[id]) estado = cloud[id];
          else if (estadoDb && String(estadoDb).trim()) estado = String(estadoDb).trim();
          else if (locales[id]) estado = locales[id];
          return { ...d, ticket_entregado: estado };
        });
        if (activo) setDinamicas(datos);
      } catch { /* si no existe la tabla de dinámicas, no se muestran tickets */ }
    };
    cargarDinamicas();
    return () => { activo = false; };
  }, []);

  // Si se abrió el modal desde el listado de entregas para editar un pendiente,
  // abre su formulario cuando ya están cargados los lugares de entrega.
  useEffect(() => {
    if (!editarId || !lugaresListos || edicionInicialAbierta.current) return;
    edicionInicialAbierta.current = true;
    const x = lista.find((y) => String(y.id) === String(editarId));
    if (x) editar(x);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editarId, lugaresListos]);

  useEffect(() => {
    if (!nubeLista) return;
    if (omitirGuardadoRef.current) { omitirGuardadoRef.current = false; return; }
    guardarPendientesGuardados(lista);
  }, [lista, nubeLista]);

  useEffect(() => {
    const cerrarConEsc = (e) => {
      if (e.key !== 'Escape') return;
      if (mostrarForm) { cerrarFormulario(); return; }
      onCerrar();
    };
    window.addEventListener('keydown', cerrarConEsc);
    return () => window.removeEventListener('keydown', cerrarConEsc);
  }, [onCerrar, mostrarForm]);

  const resumen = useMemo(() => {
    const pendientesLista = lista.filter((x) => (x.estado || 'P') !== 'E');
    const conDeuda = pendientesLista.filter((x) => Number(x.deuda) > 0);
    const totalDeuda = conDeuda.reduce((acc, x) => acc + Number(x.deuda), 0);
    const ubicaciones = [...new Set(pendientesLista.map((x) => x.ubicacion).filter(Boolean))];
    const entregados = lista.filter((x) => (x.estado || 'P') === 'E').length;
    return { total: pendientesLista.length, conDeuda: conDeuda.length, totalDeuda, ubicaciones: ubicaciones.length, entregados };
  }, [lista]);

  const conteoUbicacion = useMemo(() => {
    const map = {};
    lista.forEach((x) => {
      const u = x.ubicacion || 'Sin ubicación';
      map[u] = (map[u] || 0) + 1;
    });
    return map;
  }, [lista]);

  // Índice de tickets pendientes de dinámicas por celular y por nombre del cliente.
  const ticketsPendientesPorCliente = useMemo(() => {
    const porCelular = new Map();
    const porNombre = new Map();
    const sumar = (mapa, clave, tickets) => {
      if (!clave) return;
      const actual = mapa.get(clave) || [];
      mapa.set(clave, [...new Set([...actual, ...tickets])]);
    };
    dinamicas.forEach((d) => {
      if (normalizar(d.ticket_entregado || 'Pendiente').trim() !== 'pendiente') return;
      const tickets = ticketsDeDinamica(d);
      if (!tickets.length) return;
      const cel = normalizarCelular(d.celular_cliente);
      if (cel.length >= 7) sumar(porCelular, cel, tickets);
      const nombre = normalizar(d.nombre_completo).trim();
      if (nombre) sumar(porNombre, nombre, tickets);
    });
    return { porCelular, porNombre };
  }, [dinamicas]);

  const ticketsPendientesDe = (x) => {
    const salida = [];
    const cel = normalizarCelular(x.celular);
    if (cel.length >= 7) {
      (ticketsPendientesPorCliente.porCelular.get(cel) || []).forEach((t) => salida.push(t));
    }
    const nombre = normalizar(x.nombre).trim();
    if (nombre) {
      (ticketsPendientesPorCliente.porNombre.get(nombre) || []).forEach((t) => salida.push(t));
    }
    return [...new Set(salida)];
  };

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return lista.filter((x) => {
      const entregado = (x.estado || 'P') === 'E';
      if (vista === 'E' && !entregado) return false;
      if (vista === 'P' && entregado) return false;
      if (filtroUbicacion && (x.ubicacion || 'Sin ubicación') !== filtroUbicacion) return false;
      if (soloDeuda && !(Number(x.deuda) > 0)) return false;
      if (!q) return true;
      const texto = normalizar([
        x.nro, x.nombre, x.celular, x.ubicacion, x.lugarEntrega, x.fechaCompra, x.descripcion,
        etiquetaEstado(x.estado),
        ...(x.detalle || []), ...(x.fechas || []),
        ...(x.movimientos || []).flatMap((m) => [m.valor, m.fecha]),
        ...ticketsPendientesDe(x)
      ].join(' '));
      return texto.includes(q);
    });
  }, [lista, busqueda, filtroUbicacion, soloDeuda, vista, ticketsPendientesPorCliente]); // eslint-disable-line react-hooks/exhaustive-deps

  const modificado = useMemo(
    () => JSON.stringify(lista) !== JSON.stringify(INICIALES),
    [lista]
  );

  const totalPagosForm = useMemo(
    () => form.movimientos.reduce((acc, m) => acc + montoNumerico(m.valor), 0),
    [form.movimientos]
  );
  const pagosConMonto = useMemo(
    () => form.movimientos.filter((m) => String(m.valor ?? '').trim() !== '').length,
    [form.movimientos]
  );

  // Cliente que ya tiene el celular escrito en el formulario (se ignora el que se está editando).
  const duplicadoCelular = useMemo(() => {
    const cel = normalizarCelular(form.celular);
    if (cel.length < 7) return null;
    return lista.find(
      (x) => String(x.id) !== String(editId) && normalizarCelular(x.celular) === cel
    ) || null;
  }, [form.celular, editId, lista]);
  const modoDuplicado = !editId && Boolean(duplicadoCelular);

  const cambiar = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const abrirNuevo = () => {
    setEditId(null);
    setForm(formVacio);
    setMostrarForm(true);
  };

  const cerrarFormulario = () => {
    setEditId(null);
    setForm(formVacio);
    setMostrarForm(false);
  };

  // Devuelve el lugar de entrega registrado que corresponde a un pendiente.
  // Primero por id; si es un registro antiguo sin id, por nombre.
  const buscarIndiceLugar = (x) => {
    if (x.lugarEntregaId !== undefined && x.lugarEntregaId !== null && x.lugarEntregaId !== '') {
      const porId = lugares.findIndex((l) => String(l.id) === String(x.lugarEntregaId));
      if (porId >= 0) return porId;
    }
    const nombre = String(x.lugarEntrega || '').trim();
    if (!nombre) return -1;
    return lugares.findIndex((l) => normalizar(l.lugar) === normalizar(nombre));
  };

  const buscarLugar = (x) => {
    const i = buscarIndiceLugar(x);
    return i >= 0 ? lugares[i] : null;
  };

  // Valor del select: posición en la lista de lugares o "texto:..." si el lugar ya no está registrado.
  const valorLugar = (x) => {
    const i = buscarIndiceLugar(x);
    if (i >= 0) return String(i);
    return x.lugarEntrega ? 'texto:' + x.lugarEntrega : '';
  };

  const editar = (x) => {
    setEditId(x.id);
    setForm({
      nombre: x.nombre || '',
      celular: x.celular || '',
      ubicacion: x.ubicacion || 'Bolsa Amarilla',
      lugarEntrega: x.lugarEntrega || '',
      lugarEntregaId: valorLugar(x),
      estado: x.estado || 'P',
      deuda: x.deuda === null || x.deuda === undefined ? '' : String(x.deuda),
      fechaCompra: aISO(x.fechaCompra),
      descripcion: x.descripcion || '',
      movimientos: (x.movimientos || []).map((m) => ({
        valor: montoATexto(m.valor),
        fecha: aISO(m.fecha)
      }))
    });
    setMostrarForm(true);
  };

  const agregarMovimiento = () => {
    setForm({ ...form, movimientos: [...form.movimientos, { valor: '', fecha: '' }] });
  };

  const cambiarMovimiento = (idx, campo, valor) => {
    const movs = form.movimientos.map((m, i) => (i === idx ? { ...m, [campo]: valor } : m));
    setForm({ ...form, movimientos: movs });
  };

  const quitarMovimiento = (idx) => {
    setForm({ ...form, movimientos: form.movimientos.filter((_, i) => i !== idx) });
  };

  const guardar = (e) => {
    e.preventDefault();

    const movimientos = [];
    for (let i = 0; i < form.movimientos.length; i++) {
      const m = form.movimientos[i];
      const valorTxt = String(m.valor ?? '').trim();
      if (!valorTxt && !m.fecha) continue;
      if (!valorTxt) { avisar('error', `Escribe el monto numérico del pago ${i + 1}.`); return; }
      if (!m.fecha) { avisar('error', `Cada pago debe tener su fecha (pago ${i + 1}).`); return; }
      if (!esMontoNumerico(valorTxt)) {
        avisar('error', `El monto del pago ${i + 1} debe ser solo números (puede ser negativo).`);
        return;
      }
      movimientos.push({
        valor: Number(valorTxt.replace(',', '.')),
        fecha: m.fecha
      });
    }

    // Mismo celular: no se crea otro registro. El cliente ya está registrado
    // y se actualiza su fecha de compra, deuda y/o se agregan pagos a esa fila.
    if (duplicadoCelular) {
      const fila = duplicadoCelular.nro ?? duplicadoCelular.id;
      if (editId) {
        avisar('error', `Ese celular ya está registrado en la fila N° ${fila} (${duplicadoCelular.nombre}).`);
        return;
      }
      const hayFecha = Boolean(form.fechaCompra);
      const hayDeuda = String(form.deuda ?? '').trim() !== '';
      const hayPagos = movimientos.length > 0;
      if (!hayFecha && !hayDeuda && !hayPagos) {
        avisar('error', `El cliente ya está registrado en la fila N° ${fila} (${duplicadoCelular.nombre}). Ingresa fecha de compra, deuda o un pago para actualizarlo.`);
        return;
      }
      setLista(lista.map((x) => {
        if (String(x.id) !== String(duplicadoCelular.id)) return x;
        const actualizado = { ...x };
        if (hayFecha) actualizado.fechaCompra = form.fechaCompra;
        if (hayDeuda) actualizado.deuda = Number(form.deuda);
        if (hayPagos) actualizado.movimientos = [...(x.movimientos || []), ...movimientos];
        return actualizado;
      }));
      avisar('exito', `El cliente ya estaba registrado en la fila N° ${fila}. Se actualizó su registro.`);
      cerrarFormulario();
      return;
    }

    const nombre = form.nombre.trim();
    if (!nombre) { avisar('error', 'Escribe el nombre del cliente.'); return; }

    let lugarEntrega = '';
    let lugarEntregaId = '';
    if (String(form.lugarEntregaId || '').startsWith('texto:')) {
      lugarEntrega = String(form.lugarEntregaId).slice(6);
    } else if (form.lugarEntregaId !== '' && form.lugarEntregaId !== null && form.lugarEntregaId !== undefined) {
      const l = lugares[Number(form.lugarEntregaId)];
      if (l) {
        lugarEntrega = l.lugar;
        lugarEntregaId = l.id;
      }
    }

    const base = {
      nombre,
      celular: form.celular.trim(),
      ubicacion: form.ubicacion,
      lugarEntrega,
      lugarEntregaId,
      estado: form.estado || 'P',
      deuda: form.deuda === '' ? null : Number(form.deuda),
      fechaCompra: form.fechaCompra || '',
      descripcion: form.descripcion.trim(),
      movimientos
    };

    if (editId) {
      setLista(lista.map((x) => (x.id === editId ? { ...x, ...base } : x)));
      avisar('exito', 'Pendiente actualizado.');
    } else {
      const maxId = lista.reduce((m, x) => Math.max(m, Number(x.id) || 0), 0);
      const nuevo = {
        id: maxId + 1,
        nro: maxId + 1,
        codigo: '',
        detalle: [],
        fechas: [],
        total: null,
        ...base
      };
      setLista([...lista, nuevo]);
      avisar('exito', 'Pendiente registrado.');
    }
    cerrarFormulario();
  };

  const eliminar = (x) => {
    if (!window.confirm('¿Eliminar el pendiente de ' + x.nombre + '?')) return;
    setLista(lista.filter((y) => y.id !== x.id));
    if (editId === x.id) cerrarFormulario();
    avisar('exito', 'Pendiente eliminado.');
  };

  const asignarLugar = (x, valor) => {
    const v = String(valor ?? '');
    if (!v) {
      setLista(lista.map((y) => (y.id === x.id ? { ...y, lugarEntrega: '', lugarEntregaId: '' } : y)));
      avisar('exito', 'Lugar de entrega quitado.');
      return;
    }
    let lugarEntrega = '';
    let lugarEntregaId = '';
    if (v.startsWith('texto:')) {
      lugarEntrega = v.slice(6);
    } else {
      const l = lugares[Number(v)];
      if (l) {
        lugarEntrega = l.lugar;
        lugarEntregaId = l.id;
      }
    }
    if (!lugarEntrega) return;
    setLista(lista.map((y) => (y.id === x.id ? { ...y, lugarEntrega, lugarEntregaId } : y)));
    avisar('exito', 'Lugar de entrega actualizado.');
  };

  const asignarEstado = (x, estado) => {
    setLista(lista.map((y) => (y.id === x.id ? { ...y, estado } : y)));
    avisar('exito', 'Estado actualizado: ' + etiquetaEstado(estado) + '.');
  };

  const restaurar = () => {
    if (!window.confirm('¿Restaurar la lista original de PENDIENTES.xlsx? Se perderán los cambios guardados.')) return;
    setLista(INICIALES);
    cerrarFormulario();
    avisar('exito', 'Lista original restaurada.');
  };

  const ubicacionesFiltro = ['Bolsa Amarilla', 'Bolsa Azul', 'Maletín', 'Bici Morado', ...UBICACIONES_PENDIENTES]
    .filter((u, i, arr) => arr.indexOf(u) === i && conteoUbicacion[u]);

  // Tarjeta de un pendiente para celular (reemplaza la tabla ancha en pantallas pequeñas).
  const renderTarjeta = (x) => {
    const cel = String(x.celular || '').replace(/\D/g, '');
    const movs = movimientosOrdenados(x);
    const tieneMovs = movs.length > 0;
    const tieneDetalle = (x.detalle && x.detalle.length) || (x.fechas && x.fechas.length);
    const ticketsDinamica = ticketsPendientesDe(x);
    const colorFila = colorFilaPendiente(x, lugares);
    const estiloTarjeta = colorFila
      ? { background: colorFila.fondo, borderLeft: '5px solid ' + colorFila.solido }
      : undefined;
    const estiloDeuda = colorFila
      ? { borderColor: colorFila.solido }
      : undefined;
    return (
      <article
        key={'card-' + x.id}
        className={'pend-card' + (colorFila ? ' con-color' : '')}
        style={estiloTarjeta}
      >
        <header className="pend-card-cab">
          <div className="pend-card-titulo">
            <span className="pend-card-nro">#{x.nro}</span>
            <strong className="pend-nombre">{x.nombre}</strong>
            {cel && (
              <div className="pend-cel">
                {cel.length >= 8 ? (
                  <a href={`https://wa.me/591${cel}`} target="_blank" rel="noreferrer" title="Abrir WhatsApp">
                    📱 {x.celular}
                  </a>
                ) : (
                  <span>📱 {x.celular}</span>
                )}
              </div>
            )}
            {Number(x.deuda) > 0 && (
              <div className="pend-total-cliente">
                Sumatoria Total: {formatoBs(sumatoriaDeudaMonto(x))}
              </div>
            )}
          </div>
          <span className={'pend-ubic ' + claseUbicacion(x.ubicacion)}>{x.ubicacion || '—'}</span>
        </header>

        <div className="pend-card-grid">
          <div className="pend-card-campo">
            <span className="pend-card-etiqueta">Deuda / Monto</span>
            <strong className="pend-deuda" style={estiloDeuda}>
              {tieneMovs
                ? (Number(x.deuda) > 0 ? formatoBs(x.deuda) : 'Sin deuda')
                : (Number(x.deuda) > 0 ? formatoBs(x.deuda) : '—')}
            </strong>
          </div>

          <div className="pend-card-campo">
            <span className="pend-card-etiqueta">Estado</span>
            <select
              className={'pend-select-estado estado-' + normalizar(x.estado || 'P').slice(0, 1)}
              value={x.estado || 'P'}
              onChange={(e) => asignarEstado(x, e.target.value)}
              title="Estado del pendiente"
            >
              {ESTADOS_PENDIENTES.map((e) => (
                <option key={e.valor} value={e.valor}>{e.etiqueta}</option>
              ))}
            </select>
          </div>

          <div className="pend-card-campo pend-card-ancho">
            <span className="pend-card-etiqueta">Lugar de entrega</span>
            <select
              className={'pend-select-lugar' + (x.lugarEntrega ? ' con-lugar' : '')}
              value={valorLugar(x)}
              onChange={(e) => asignarLugar(x, e.target.value)}
              title="Lugar de entrega"
            >
              <option value="">— Seleccionar —</option>
              {lugares.map((l, i) => (
                <option key={l.id ?? i} value={String(i)}>
                  {l.lugar}{l.ciudad ? ' — ' + l.ciudad : ''}
                </option>
              ))}
              {x.lugarEntrega && !buscarLugar(x) && (
                <option value={'texto:' + x.lugarEntrega}>{x.lugarEntrega}</option>
              )}
            </select>
          </div>

          <div className="pend-card-campo pend-card-ancho">
            <span className="pend-card-etiqueta">{tieneMovs ? 'Fecha compra / pago' : 'Fecha compra / pago'}</span>
            {tieneMovs ? (
              <div className="pend-card-movs">
                {movs.map((m, j) => (
                  <div className="pend-card-mov" key={j}>
                    <span className="pend-monto-mov">
                      {typeof m.valor === 'number' ? formatoBs(m.valor) : m.valor}
                    </span>
                    {m.fecha
                      ? <span className="pend-dato pend-fecha">📅 {fechaCorta(m.fecha)}</span>
                      : <span className="pend-dato pend-sin-fecha">Sin fecha</span>}
                  </div>
                ))}
              </div>
            ) : x.fechaCompra ? (
              <span className="pend-dato pend-fecha">🛒 {fechaCorta(x.fechaCompra)}</span>
            ) : (
              <span className="pend-sin-deuda">—</span>
            )}
          </div>

          {(x.descripcion || tieneDetalle || ticketsDinamica.length > 0) && (
            <div className="pend-card-campo pend-card-ancho">
              <span className="pend-card-etiqueta">Descripción / detalle</span>
              {x.descripcion && <span className="pend-desc">{x.descripcion}</span>}
              {tieneDetalle && (
                <div className="pend-detalle">
                  {(x.detalle || []).map((d, i) => (
                    <span key={i} className="pend-dato">
                      {typeof d === 'number' ? formatoBs(d) : d}
                    </span>
                  ))}
                  {(x.fechas || []).map((f, i) => (
                    <span key={'f' + i} className="pend-dato pend-fecha" title={f}>
                      📅 {fechaCorta(f)}
                    </span>
                  ))}
                </div>
              )}
              {ticketsDinamica.length > 0 && (
                <div className="pend-detalle pend-tickets">
                  <span
                    className="pend-tickets-etiqueta"
                    title="Solo se muestran los números de tickets de dinámica en estado Pendiente (los entregados no aparecen)"
                  >
                    🎟️ Tickets pendientes:
                  </span>
                  {ticketsDinamica.map((t) => (
                    <span
                      key={t}
                      className="pend-dato pend-ticket"
                      title="Ticket de dinámica en estado Pendiente (sin entregar)"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <footer className="pend-card-acciones">
          <button type="button" className="btn-pend-editar" onClick={() => editar(x)} title="Editar pendiente">
            ✏️ Editar
          </button>
          <button type="button" className="btn-pend-eliminar" onClick={() => eliminar(x)} title="Eliminar pendiente">
            🗑️
          </button>
        </footer>
      </article>
    );
  };

  return (
    <div className="modal-fondo" onClick={onCerrar}>
      <div className="modal-entrega modal-pendientes" onClick={(e) => e.stopPropagation()}>
        <div className="modal-entrega-cabecera">
          <div>
            <h2>📌 Pendientes</h2>
            <p className="sub">Clientes con entregas pendientes · {resumen.total} registrados</p>
          </div>
          <button type="button" className="modal-entrega-cerrar" onClick={onCerrar} title="Cerrar ventana">✕</button>
        </div>

        <div className="modal-entrega-cuerpo pendientes-cuerpo">
          <div className="pend-resumen">
            <div className="pend-resumen-item">
              <span>Total pendientes</span>
              <strong>{resumen.total}</strong>
            </div>
            <div className="pend-resumen-item pend-resumen-deuda">
              <span>Clientes con deuda</span>
              <strong>{resumen.conDeuda}</strong>
            </div>
            <div className="pend-resumen-item pend-resumen-deuda">
              <span>Deuda total</span>
              <strong>{formatoBs(resumen.totalDeuda)}</strong>
            </div>
            <div className="pend-resumen-item">
              <span>Ubicaciones</span>
              <strong>{resumen.ubicaciones}</strong>
            </div>
          </div>

          <div className="pend-barra">
            <input
              type="search"
              className="pend-buscar"
              placeholder="🔍 Buscar por nombre, celular, lugar de entrega, ubicación..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <button
              type="button"
              className="btn-pend-nuevo"
              onClick={() => {
                if (mostrarForm) cerrarFormulario();
                else abrirNuevo();
              }}
            >
              {mostrarForm ? '✕ Cancelar' : '➕ Registrar pendiente'}
            </button>
          </div>

          {mostrarForm && (
            <div className="pend-form-modal-fondo" onClick={cerrarFormulario} role="dialog" aria-modal="true">
              <div className="pend-form-modal" onClick={(e) => e.stopPropagation()}>
                <div className="pend-form-modal-cab">
                  <div className="pend-form-titulo">
                    {editId ? '✏️ Editando pendiente' : modoDuplicado ? '🔁 Cliente ya registrado' : '➕ Nuevo pendiente'}
                  </div>
                  <button type="button" className="modal-entrega-cerrar" onClick={cerrarFormulario} title="Cerrar formulario">✕</button>
                </div>
                <form className="pend-form" onSubmit={guardar}>
                  {duplicadoCelular && (
                <div className="full pend-aviso-duplicado">
                  ⚠️ El cliente ya está registrado en la fila N° {duplicadoCelular.nro ?? duplicadoCelular.id}
                  {' '}({duplicadoCelular.nombre}).
                  {modoDuplicado
                    ? ' No se creará un registro nuevo: puedes actualizar su fecha de compra, registrar deuda y agregar pagos.'
                    : ' No puedes usar ese celular en otro registro.'}
                </div>
              )}
              <div>
                <label>Nombre del cliente *</label>
                <input
                  name="nombre"
                  value={modoDuplicado ? duplicadoCelular.nombre : form.nombre}
                  onChange={cambiar}
                  placeholder="Ej: Juana Perez"
                  readOnly={modoDuplicado}
                  required
                />
              </div>
              <div>
                <label>Celular</label>
                <input name="celular" value={form.celular} onChange={cambiar} placeholder="Ej: 71234567" inputMode="numeric" />
              </div>
              <div>
                <label>Ubicación</label>
                <select
                  name="ubicacion"
                  value={modoDuplicado ? duplicadoCelular.ubicacion : form.ubicacion}
                  onChange={cambiar}
                  disabled={modoDuplicado}
                >
                  {UBICACIONES_PENDIENTES.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              {!modoDuplicado && (
                <div>
                  <label>Estado</label>
                  <select name="estado" value={form.estado} onChange={cambiar}>
                    {ESTADOS_PENDIENTES.map((e) => (
                      <option key={e.valor} value={e.valor}>{e.etiqueta}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label>{modoDuplicado ? 'Registrar deuda (Bs)' : 'Deuda (Bs)'}</label>
                <input name="deuda" type="number" min="0" step="0.01" value={form.deuda} onChange={cambiar} placeholder="Opcional" />
              </div>
              {!modoDuplicado && (
                <div>
                  <label>Lugar de entrega</label>
                  <select
                    name="lugarEntregaId"
                    value={form.lugarEntregaId}
                    onChange={(e) => setForm({ ...form, lugarEntregaId: e.target.value })}
                  >
                    <option value="">— Seleccionar lugar —</option>
                    {lugares.map((l, i) => (
                      <option key={l.id ?? i} value={String(i)}>
                        {l.lugar}{l.ciudad ? ' — ' + l.ciudad : ''}
                      </option>
                    ))}
                    {String(form.lugarEntregaId).startsWith('texto:') && (
                      <option value={form.lugarEntregaId}>{String(form.lugarEntregaId).slice(6)}</option>
                    )}
                  </select>
                  {lugares.length === 0 && (
                    <small className="hint">No hay lugares registrados. Créalos en Configuración → Lugares de Entrega.</small>
                  )}
                </div>
              )}
              <div>
                <label>{modoDuplicado ? 'Fecha de compra (actualizar)' : 'Fecha de compra / pago'}</label>
                <input name="fechaCompra" type="date" value={form.fechaCompra} onChange={cambiar} />
              </div>
              {!modoDuplicado && (
                <div className="full">
                  <label>Descripción / observación</label>
                  <input name="descripcion" value={form.descripcion} onChange={cambiar} placeholder="Ej: Regalo, Cochabamba, pago pendiente..." />
                </div>
              )}

              <div className="full pend-pagos">
                <div className="pend-pagos-cabecera">
                  <label>{modoDuplicado ? '💵 Agregar pago (se sumará a los pagos del cliente)' : '💵 Pagos / movimientos (cada pago debe tener su fecha)'}</label>
                  <button type="button" className="btn-pend-add-pago" onClick={agregarMovimiento}>
                    ➕ Agregar pago
                  </button>
                </div>
                <div className="pend-total-pagos">
                  <span>Total de pagos ({pagosConMonto})</span>
                  <strong>{formatoBs(totalPagosForm)}</strong>
                </div>
                {form.movimientos.length === 0 && (
                  <p className="hint" style={{ margin: 0 }}>Sin pagos registrados. Usa “Agregar pago” para registrar montos con su fecha.</p>
                )}
                {form.movimientos.map((m, idx) => (
                  <div className="pend-pago-fila" key={idx}>
                    <input
                      type="number"
                      step="any"
                      value={m.valor}
                      onChange={(e) => cambiarMovimiento(idx, 'valor', e.target.value)}
                      placeholder="Monto (ej: 33 o -33)"
                    />
                    <input
                      type="date"
                      value={m.fecha}
                      onChange={(e) => cambiarMovimiento(idx, 'fecha', e.target.value)}
                      title="Fecha del pago"
                      required
                    />
                    <button
                      type="button"
                      className="btn-pend-quitar-pago"
                      onClick={() => quitarMovimiento(idx)}
                      title="Quitar pago"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <div className="full pend-form-acciones">
                <button type="button" className="btn-cancelar" onClick={cerrarFormulario}>Cancelar</button>
                <button type="submit" className="btn-pend-guardar">
                  {editId ? '💾 Guardar cambios' : modoDuplicado ? '💾 Actualizar registro' : '💾 Guardar pendiente'}
                </button>
              </div>
                </form>
              </div>
            </div>
          )}

          <div className="pend-vistas">
            <button
              type="button"
              className={'pend-vista' + (vista === 'P' ? ' activa' : '')}
              onClick={() => setVista('P')}
            >
              📋 Pendientes ({resumen.total})
            </button>
            <button
              type="button"
              className={'pend-vista' + (vista === 'E' ? ' activa' : '')}
              onClick={() => setVista('E')}
            >
              ✅ Entregados ({resumen.entregados})
            </button>
          </div>

          <div className="pend-chips">
            <button
              type="button"
              className={'pend-chip' + (filtroUbicacion === '' && !soloDeuda ? ' activo' : '')}
              onClick={() => { setFiltroUbicacion(''); setSoloDeuda(false); }}
            >
              Todas ({resumen.total})
            </button>
            {ubicacionesFiltro.map((u) => (
              <button
                key={u}
                type="button"
                className={'pend-chip' + (filtroUbicacion === u ? ' activo' : '')}
                onClick={() => setFiltroUbicacion(filtroUbicacion === u ? '' : u)}
              >
                {u} ({conteoUbicacion[u]})
              </button>
            ))}
            <button
              type="button"
              className={'pend-chip pend-chip-deuda' + (soloDeuda ? ' activo' : '')}
              onClick={() => setSoloDeuda(!soloDeuda)}
            >
              💰 Solo con deuda ({resumen.conDeuda})
            </button>
          </div>

          <div className="pend-leyenda-colores">
            <span><i style={{ background: '#ea580c' }} />Con deuda (fila naranja)</span>
            <span><i style={{ background: '#7c3aed' }} />Teleférico Morado</span>
            <span><i style={{ background: '#16a34a' }} />Paquetería El Alto</span>
            <span><i style={{ background: '#2563eb' }} />Paquetería La Paz</span>
            <span><i style={{ background: '#eab308' }} />Paquetería Zona Sur</span>
          </div>

          {filtrados.length === 0 ? (
            <p className="empty">
              {vista === 'E'
                ? 'Aún no hay pendientes entregados.'
                : 'No hay pendientes que coincidan con la búsqueda.'}
            </p>
          ) : (
            <>
            <div className="pend-cards">
              {filtrados.map((x) => renderTarjeta(x))}
            </div>
            <div className="pend-tabla-wrap">
              <table className="pend-tabla">
                <thead>
                  <tr>
                    <th>N°</th>
                    <th>Cliente</th>
                    <th>Ubicación</th>
                    <th>Deuda / Monto</th>
                    <th>Lugar de entrega</th>
                    <th>Estado</th>
                    <th>Fecha compra / pago</th>
                    <th>Descripción / detalle</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filtrados.flatMap((x) => {
                    const cel = String(x.celular || '').replace(/\D/g, '');
                    const movs = movimientosOrdenados(x);
                    const tieneMovs = movs.length > 0;
                    const tieneDetalle = (x.detalle && x.detalle.length) || (x.fechas && x.fechas.length);
                    const ticketsDinamica = ticketsPendientesDe(x);
                    const colorFila = colorFilaPendiente(x, lugares);
                    const claseColor = colorFila ? ' con-color' : '';
                    const estiloColor = colorFila
                      ? { '--fila-fondo': colorFila.fondo, '--fila-linea': colorFila.solido }
                      : undefined;
                    const estiloLinea = colorFila
                      ? { borderLeft: '5px solid ' + colorFila.solido }
                      : undefined;

                    const celdaCliente = (
                      <>
                        <strong className="pend-nombre">{x.nombre}</strong>
                        {cel && (
                          <div className="pend-cel">
                            {cel.length >= 8 ? (
                              <a href={`https://wa.me/591${cel}`} target="_blank" rel="noreferrer" title="Abrir WhatsApp">
                                📱 {x.celular}
                              </a>
                            ) : (
                              <span>📱 {x.celular}</span>
                            )}
                          </div>
                        )}
                        {Number(x.deuda) > 0 ? (
                          <div className="pend-total-cliente">
                            Sumatoria Total: {formatoBs(sumatoriaDeudaMonto(x))}
                          </div>
                        ) : tieneMovs ? (
                          <div className="pend-total-cliente">
                            Sin deuda
                          </div>
                        ) : null}
                      </>
                    );

                    const celdaUbicacion = (
                      <span className={'pend-ubic ' + claseUbicacion(x.ubicacion)}>{x.ubicacion || '—'}</span>
                    );

                    // El value de cada opción es su posición en la lista cargada de lugares.
                    const celdaLugar = (
                      <select
                        className={'pend-select-lugar' + (x.lugarEntrega ? ' con-lugar' : '')}
                        value={valorLugar(x)}
                        onChange={(e) => asignarLugar(x, e.target.value)}
                        title="Lugar de entrega"
                      >
                        <option value="">— Seleccionar —</option>
                        {lugares.map((l, i) => (
                          <option key={l.id ?? i} value={String(i)}>
                            {l.lugar}{l.ciudad ? ' — ' + l.ciudad : ''}
                          </option>
                        ))}
                        {x.lugarEntrega && !buscarLugar(x) && (
                          <option value={'texto:' + x.lugarEntrega}>{x.lugarEntrega}</option>
                        )}
                      </select>
                    );

                    const celdaEstado = (
                      <select
                        className={'pend-select-estado estado-' + normalizar(x.estado || 'P').slice(0, 1)}
                        value={x.estado || 'P'}
                        onChange={(e) => asignarEstado(x, e.target.value)}
                        title="Estado del pendiente"
                      >
                        {ESTADOS_PENDIENTES.map((e) => (
                          <option key={e.valor} value={e.valor}>{e.etiqueta}</option>
                        ))}
                      </select>
                    );

                    const celdaAcciones = (
                      <div className="pend-acciones-botones">
                        <button
                          type="button"
                          className="btn-pend-editar"
                          onClick={() => editar(x)}
                          title="Editar pendiente"
                        >
                          ✏️ Editar
                        </button>
                        <button
                          type="button"
                          className="btn-pend-eliminar"
                          onClick={() => eliminar(x)}
                          title="Eliminar pendiente"
                        >
                          🗑️
                        </button>
                      </div>
                    );

                    const detalleExtra = (
                      <>
                        {x.descripcion && <span className="pend-desc">{x.descripcion}</span>}
                        {tieneDetalle && (
                          <div className="pend-detalle">
                            {(x.detalle || []).map((d, i) => (
                              <span key={i} className="pend-dato">
                                {typeof d === 'number' ? formatoBs(d) : d}
                              </span>
                            ))}
                            {(x.fechas || []).map((f, i) => (
                              <span key={'f' + i} className="pend-dato pend-fecha" title={f}>
                                📅 {fechaCorta(f)}
                              </span>
                            ))}
                          </div>
                        )}
                        {ticketsDinamica.length > 0 && (
                          <div className="pend-detalle pend-tickets">
                            <span
                              className="pend-tickets-etiqueta"
                              title="Solo se muestran los números de tickets de dinámica en estado Pendiente (los entregados no aparecen)"
                            >
                              🎟️ Tickets pendientes:
                            </span>
                            {ticketsDinamica.map((t) => (
                              <span
                                key={t}
                                className="pend-dato pend-ticket"
                                title="Ticket de dinámica en estado Pendiente (sin entregar)"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </>
                    );

                    // Clientes con pagos/movimientos: una fila por cada monto con su fecha,
                    // para ver el detalle ordenado en la columna "Fecha compra / pago".
                    if (tieneMovs) {
                      return movs.map((m, j) => {
                        const primera = j === 0;
                        return (
                          <Fragment key={x.id + '-m' + j}>
                            <tr className={'pend-fila-mov' + (primera ? ' pend-fila-inicio' : '') + claseColor} style={estiloColor}>
                              {primera && (
                                <td rowSpan={movs.length} data-label="N°" className="pend-nro" style={estiloLinea}>{x.nro}</td>
                              )}
                              {primera && (
                                <td rowSpan={movs.length} data-label="Cliente">{celdaCliente}</td>
                              )}
                              {primera && (
                                <td rowSpan={movs.length} data-label="Ubicación">{celdaUbicacion}</td>
                              )}
                              <td data-label="Deuda / Monto" className="pend-deuda pend-monto-mov">
                                {typeof m.valor === 'number' ? formatoBs(m.valor) : m.valor}
                              </td>
                              {primera && (
                                <td rowSpan={movs.length} data-label="Lugar de entrega">{celdaLugar}</td>
                              )}
                              {primera && (
                                <td rowSpan={movs.length} data-label="Estado">{celdaEstado}</td>
                              )}
                              <td data-label="Fecha compra / pago">
                                {m.fecha
                                  ? <span className="pend-dato pend-fecha">📅 {fechaCorta(m.fecha)}</span>
                                  : <span className="pend-dato pend-sin-fecha">Sin fecha</span>}
                              </td>
                              <td data-label="Descripción / detalle">
                                {primera ? detalleExtra : null}
                              </td>
                              {primera && (
                                <td rowSpan={movs.length} data-label="Acciones" className="pend-acciones">
                                  {celdaAcciones}
                                </td>
                              )}
                            </tr>
                          </Fragment>
                        );
                      });
                    }

                    return [
                      <tr key={x.id} className={claseColor.trim()} style={estiloColor}>
                        <td data-label="N°" className="pend-nro" style={estiloLinea}>{x.nro}</td>
                        <td data-label="Cliente">{celdaCliente}</td>
                        <td data-label="Ubicación">{celdaUbicacion}</td>
                        <td data-label="Deuda / Monto" className="pend-deuda">
                          {Number(x.deuda) > 0 ? formatoBs(x.deuda) : <span className="pend-sin-deuda">—</span>}
                        </td>
                        <td data-label="Lugar de entrega">{celdaLugar}</td>
                        <td data-label="Estado">{celdaEstado}</td>
                        <td data-label="Fecha compra / pago">
                          {x.fechaCompra
                            ? <span className="pend-dato pend-fecha">🛒 {fechaCorta(x.fechaCompra)}</span>
                            : <span className="pend-sin-deuda">—</span>}
                        </td>
                        <td data-label="Descripción / detalle">
                          {(x.descripcion || tieneDetalle || ticketsDinamica.length > 0) ? detalleExtra : <span className="pend-sin-deuda">—</span>}
                        </td>
                        <td data-label="Acciones" className="pend-acciones">
                          {celdaAcciones}
                        </td>
                      </tr>
                    ];
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}

          <div className="pend-pie">
            <span>Mostrando {filtrados.length} de {lista.length} pendientes</span>
            <div className="pend-pie-botones">
              {modificado && (
                <button type="button" className="btn-pend-restaurar" onClick={restaurar}>
                  ↺ Restaurar lista original
                </button>
              )}
              <button type="button" className="btn-cancelar" onClick={onCerrar}>Cerrar</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
