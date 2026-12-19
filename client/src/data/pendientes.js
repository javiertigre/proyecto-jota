// Datos reales de clientes con entregas pendientes (fuente: public/PENDIENTES.xlsx).
// Se usan como registro inicial; las modificaciones se guardan en el navegador (localStorage)
// y se sincronizan en la nube para que la web y el celular vean los mismos datos.
import { api } from '../api.js';
export const PENDIENTES_INICIALES = [
  {"id":1,"nro":1,"nombre":"Mariza Vasquez Sandoval","celular":"76724020","codigo":"","ubicacion":"Bolsa Amarilla","deuda":27,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":2,"nro":2,"nombre":"Isabel Canaza","celular":"67147083","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":3,"nro":3,"nombre":"Erminia Gutierrez","celular":"63322170","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"SANTA CRUZ","detalle":[],"fechas":[],"total":null},
  {"id":4,"nro":4,"nombre":"Mariela Antezana","celular":"72398826","codigo":"","ubicacion":"Bici Morado","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":5,"nro":5,"nombre":"Vilma Agramont Villegas","celular":"65605765","codigo":"","ubicacion":"Bici Morado","deuda":156,"descripcion":"APOLO","detalle":["pago 284","fisico 30"],"fechas":[],"total":156},
  {"id":6,"nro":6,"nombre":"Rusena","celular":"75278734","codigo":"","ubicacion":"Bici Morado","deuda":348,"descripcion":"","detalle":[50,75,88,87,48],"fechas":[],"total":348},
  {"id":8,"nro":8,"nombre":"Rosmery Choque","celular":"73705315","codigo":"","ubicacion":"Bolsa Azul","deuda":150,"descripcion":"","detalle":[180,"pago 50","Debe 10",10],"fechas":[],"total":150},
  {"id":9,"nro":9,"nombre":"Eva Laura","celular":"72571315","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":10,"nro":10,"nombre":"Ruth Arevalo","celular":"72468509","codigo":"","ubicacion":"Bici Morado","deuda":null,"descripcion":"ORURO","detalle":[],"fechas":[],"total":null},
  {"id":11,"nro":11,"nombre":"Veronica Antezana","celular":"72398826","codigo":"","ubicacion":"Bici Morado","deuda":null,"descripcion":"VILLAZÓN","detalle":[],"fechas":[],"total":null},
  {"id":12,"nro":12,"nombre":"Liliana Mendoiza","celular":"77770405","codigo":"","ubicacion":"Maletín","deuda":130,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":13,"nro":13,"nombre":"Pamela Velasco - Gustavo Villarroel Ayaviri","celular":"72769059","codigo":"","ubicacion":"Bici Morado","deuda":null,"descripcion":"Cochabamba","detalle":[],"fechas":[],"total":null},
  {"id":14,"nro":14,"nombre":"Jose Carrasco","celular":"69378108","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"movimientos":[],"total":null},
  {"id":15,"nro":15,"nombre":"Sony","celular":"76241474","codigo":"","ubicacion":"Bici Morado","deuda":452,"descripcion":"","detalle":[],"fechas":[],"movimientos":[{"valor":286,"fecha":null},{"valor":500,"fecha":null},{"valor":188,"fecha":"2026-11-12"},{"valor":"PAGO 100","fecha":"2026-11-12"},{"valor":"PAGO 150","fecha":"2026-11-15"},{"valor":55,"fecha":"2026-11-17"},{"valor":"pago 140","fecha":"2026-11-20"},{"valor":90,"fecha":"2026-11-24"},{"valor":"PAGO 220","fecha":"2026-11-26"},{"valor":33,"fecha":"2026-11-27"},{"valor":220,"fecha":"2026-11-29"},{"valor":90,"fecha":"2026-12-13"},{"valor":33,"fecha":"2026-12-16"}],"total":452},
  {"id":16,"nro":16,"nombre":"Felicidad","celular":"68098254","codigo":"","ubicacion":"Bici Morado","deuda":1464,"descripcion":"","detalle":[313,818,245],"fechas":[],"total":1464},
  {"id":17,"nro":17,"nombre":"Marioly Chavez","celular":"62585351","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"Regalo","detalle":[],"fechas":[],"total":null},
  {"id":18,"nro":18,"nombre":"Reina Cocarico","celular":"70594672","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":19,"nro":19,"nombre":"Laura Orozco","celular":"60691634","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"Dinámica","detalle":[],"fechas":[],"total":null},
  {"id":20,"nro":20,"nombre":"Oliver Karyin","celular":"67665796","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":21,"nro":21,"nombre":"Ximena Magne","celular":"70554883","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":22,"nro":22,"nombre":"Martin Sanchez","celular":"74066100","codigo":"","ubicacion":"Bolsa Amarilla","deuda":150,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":23,"nro":23,"nombre":"Maria Teresa","celular":"70618422","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":24,"nro":24,"nombre":"Libertad Torrez Callau","celular":"79594102","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":25,"nro":25,"nombre":"Madeon 2002","celular":"51923643226","codigo":"","ubicacion":"Bolsa Azul","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":26,"nro":26,"nombre":"Karolo Miranda","celular":"69851945","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"Regalo","detalle":[],"fechas":[],"total":null},
  {"id":27,"nro":27,"nombre":"Judith Cahuaya Conde","celular":"62580537","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":28,"nro":28,"nombre":"Ana Bernal Moreno","celular":"75668646","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":29,"nro":29,"nombre":"Xiomara Magne Huanca","celular":"77513147","codigo":"","ubicacion":"Bolsa Azul","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":30,"nro":30,"nombre":"Mariana Choque Velasquez","celular":"64133158","codigo":"","ubicacion":"Bolsa Azul","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":31,"nro":31,"nombre":"Isabel Mejia","celular":"69808568","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":32,"nro":32,"nombre":"Jaqueline Pacheco","celular":"72596190","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"Regalo","detalle":[],"fechas":[],"total":null},
  {"id":33,"nro":33,"nombre":"Kely Plaza","celular":"73373709","codigo":"","ubicacion":"Bici Morado","deuda":null,"descripcion":"SANTA CRUZ","detalle":[],"fechas":[],"total":null},
  {"id":34,"nro":34,"nombre":"Lorena Choque","celular":"76816650","codigo":"","ubicacion":"Bolsa Azul","deuda":55,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":35,"nro":35,"nombre":"Nancy Copa Lima","celular":"62753900","codigo":"","ubicacion":"Bici Morado","deuda":null,"descripcion":"SANTA CRUZ","detalle":[],"fechas":[],"total":null},
  {"id":36,"nro":36,"nombre":"Richard Estrada Beltran","celular":"73837449","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":37,"nro":37,"nombre":"Jeannette Yulenca Ali Montecinos","celular":"72093945","codigo":"","ubicacion":"Bici Morado","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":38,"nro":38,"nombre":"Faviola Mamani Licito","celular":"63555635","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":39,"nro":39,"nombre":"Sonia Donaire Alcocer","celular":"69564700","codigo":"","ubicacion":"Bolsa Azul","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":40,"nro":40,"nombre":"Noelia Huayna Quiñones","celular":"61632613","codigo":"","ubicacion":"Bolsa Azul","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":41,"nro":41,"nombre":"Maria Antezana Soliz","celular":"65178308","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":42,"nro":42,"nombre":"Rocio Huanca Tintaya","celular":"75244046","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":43,"nro":43,"nombre":"Nelly Ticona Aruquipa","celular":"69767585","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":44,"nro":44,"nombre":"Monica Zuñagua Quispe","celular":"78865798","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":45,"nro":45,"nombre":"Marlene Rocha Yujra","celular":"79136610","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":46,"nro":46,"nombre":"Zulema Paola Lozano Velasco","celular":"71931296","codigo":"","ubicacion":"Maletín","deuda":null,"descripcion":"Regalo","detalle":[],"fechas":[],"total":null},
  {"id":47,"nro":47,"nombre":"Linda Manzaneda Rojas","celular":"70137616","codigo":"","ubicacion":"Bolsa Amarilla","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":48,"nro":48,"nombre":"Patricia Herrrera","celular":"70560526","codigo":"","ubicacion":"Bolsa Amarilla","deuda":55,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":49,"nro":49,"nombre":"Melvis Quisbert Acochin","celular":"76564084","codigo":"","ubicacion":"Bolsa Azul","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null},
  {"id":50,"nro":50,"nombre":"Rosario Mamanni Marca","celular":"73245745","codigo":"","ubicacion":"Bolsa Azul","deuda":null,"descripcion":"","detalle":[],"fechas":[],"total":null}
];

export const UBICACIONES_PENDIENTES = ['Bolsa Amarilla', 'Bolsa Azul', 'Maletín', 'Bici Morado'];

export const ESTADOS_PENDIENTES = [
  { valor: 'P', etiqueta: '⏳ Pendiente' },
  { valor: 'D', etiqueta: '💳 Con deuda' },
  { valor: 'E', etiqueta: '✅ Entregado' }
];

export const etiquetaEstado = (valor) => {
  const e = ESTADOS_PENDIENTES.find((x) => x.valor === valor);
  return e ? e.etiqueta : ESTADOS_PENDIENTES[0].etiqueta;
};

// Clave de almacenamiento local donde se guardan los pendientes (compartida con el reporte de entregas).
export const CLAVE_PENDIENTES_LS = 'jota_pendientes_v3';
// Clave donde se guarda la versión más alta de los pendientes locales.
export const CLAVE_PENDIENTES_TS = 'jota_pendientes_actualizado_en';

const limpiar = (p) => {
  const copia = { ...p };
  delete copia._ts;
  delete copia._eliminado;
  return copia;
};

const normalizarEntrada = (p) => ({
  ...p,
  _ts: Number(p && p._ts) || 0,
  _eliminado: !!(p && p._eliminado)
});

const estable = (v) => {
  if (Array.isArray(v)) return '[' + v.map(estable).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + estable(v[k])).join(',') + '}';
  }
  return JSON.stringify(v);
};

const iguales = (a, b) => estable(a) === estable(b);

// Puntaje para migrar listas antiguas (sin versión por cliente): prefiere la entrada
// con más información útil (entregado, deuda, lugar asignado, movimientos, etc.).
const puntajeLegacy = (p) => {
  if (!p || p._eliminado) return -1;
  let s = 0;
  const estado = String(p.estado || 'P').toUpperCase();
  if (estado === 'E') s += 1000;
  else if (estado === 'D') s += 500;
  if (String(p.lugarEntrega || '').trim()) s += 200;
  s += (Array.isArray(p.movimientos) ? p.movimientos.length : 0) * 10;
  s += (Array.isArray(p.detalle) ? p.detalle.length : 0) * 5;
  s += (Array.isArray(p.fechas) ? p.fechas.length : 0) * 2;
  if (String(p.codigo || '').trim()) s += 3;
  if (String(p.descripcion || '').trim()) s += 3;
  if (p.total !== null && p.total !== undefined) s += 1;
  return s;
};

function leerPendientesLocalFull() {
  try {
    const raw = localStorage.getItem(CLAVE_PENDIENTES_LS);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (Array.isArray(data)) {
      return data.filter((x) => x && typeof x === 'object').map(normalizarEntrada);
    }
  } catch { /* ignorar */ }
  return [];
}

function guardarLocalFull(full) {
  const lista = Array.isArray(full) ? full : [];
  const maxTs = lista.reduce((m, p) => Math.max(m, Number(p && p._ts) || 0), 0);
  try {
    localStorage.setItem(CLAVE_PENDIENTES_LS, JSON.stringify(lista));
    localStorage.setItem(CLAVE_PENDIENTES_TS, String(maxTs));
  } catch { /* sin almacenamiento */ }
  try {
    window.dispatchEvent(new CustomEvent('jota-pendientes-actualizados'));
  } catch { /* sin window */ }
}

// Devuelve la lista activa de pendientes guardada en el navegador (sin eliminados ni metadatos).
export function leerPendientesGuardados() {
  return leerPendientesLocalFull()
    .filter((p) => !p._eliminado)
    .map(limpiar);
}

export function leerPendientesActualizadoEn() {
  try {
    return Number(localStorage.getItem(CLAVE_PENDIENTES_TS)) || 0;
  } catch {
    return 0;
  }
}

// Guarda la lista de pendientes solo en este dispositivo y avisa a las pantallas.
export function guardarPendientesLocal(lista) {
  guardarLocalFull((Array.isArray(lista) ? lista : []).map(normalizarEntrada));
}

// Combina dos listas completas (locales y de la nube) cliente por cliente.
// Cada cliente tiene su propia versión (_ts): gana la versión más alta, así dos
// dispositivos que cambian clientes distintos no se pisan entre sí.
function fusionarListas(localFull, cloudFull) {
  const locales = Array.isArray(localFull) ? localFull.map(normalizarEntrada) : [];
  const nube = Array.isArray(cloudFull) ? cloudFull.map(normalizarEntrada) : [];
  const idsNube = new Set(nube.map((p) => String(p.id)));
  const mapa = new Map();

  const agregar = (item) => {
    if (!item || item.id === undefined || item.id === null) return;
    const id = String(item.id);
    const prev = mapa.get(id);
    if (!prev) {
      mapa.set(id, item);
      return;
    }
    if (item._ts > prev._ts) {
      mapa.set(id, item);
      return;
    }
    if (item._ts < prev._ts) return;
    // Misma versión: en listas antiguas gana la más completa; si empatan,
    // se elige de forma determinista para que todos los equipos converjan igual.
    const sp = puntajeLegacy(prev);
    const sn = puntajeLegacy(item);
    if (sn > sp) {
      mapa.set(id, item);
    } else if (sn === sp && estable(limpiar(item)) > estable(limpiar(prev))) {
      mapa.set(id, item);
    }
  };

  nube.forEach(agregar);
  locales.forEach((p) => {
    const id = String(p.id);
    // En listas antiguas sin versión, si la nube ya no tiene ese cliente es porque
    // fue eliminado en otro dispositivo: no lo resucitamos.
    if (!p._ts && nube.length && !idsNube.has(id)) return;
    agregar(p);
  });

  return [...mapa.values()].sort((a, b) => {
    const na = Number(a.id);
    const nb = Number(b.id);
    if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
    return String(a.id).localeCompare(String(b.id));
  });
}

// Última lista conocida de la nube: sirve para no pisar cambios de otros equipos al guardar.
let ultimaNubeFull = null;

// Cola de subida: evita que dos guardados rápidos se suban en desorden.
let colaSubida = Promise.resolve();
let pendientePorSubir = null;
let subidaFallida = false;

// Sube la lista completa de pendientes a la nube (para compartirla entre dispositivos).
export function subirPendientesCloud(lista, actualizadoEn) {
  const datosLista = Array.isArray(lista) ? lista.map(normalizarEntrada) : [];
  const ts = Number(actualizadoEn) || datosLista.reduce((m, p) => Math.max(m, p._ts || 0), 0);
  pendientePorSubir = {
    pendientes: datosLista,
    actualizadoEn: ts
  };
  colaSubida = colaSubida.then(async () => {
    const datos = pendientePorSubir;
    if (!datos) return !subidaFallida;
    pendientePorSubir = null;
    try {
      await api.put('/api/pendientes', datos);
      subidaFallida = false;
      return true;
    } catch (e) {
      subidaFallida = true;
      console.warn('No se pudieron sincronizar los pendientes en la nube:', e && e.message);
      return false;
    }
  }).catch(() => false);
  return colaSubida;
}

// Toma la lista activa que modificó el usuario, detecta qué clientes cambiaron o se
// eliminaron, les asigna una versión nueva y la fusiona con la última lista de la nube.
function prepararCambiosLocales(listaActiva) {
  const anterior = leerPendientesLocalFull();
  const base = fusionarListas(anterior, ultimaNubeFull || []);
  const baseMap = new Map(base.map((p) => [String(p.id), p]));
  const anteriorMap = new Map(anterior.map((p) => [String(p.id), p]));
  let maxTs = base.reduce((m, p) => Math.max(m, p._ts || 0), 0);

  const entrantes = (Array.isArray(listaActiva) ? listaActiva : [])
    .filter((p) => p && typeof p === 'object' && p.id !== undefined && p.id !== null)
    .map((p) => limpiar(p));
  const idsEntrantes = new Set(entrantes.map((p) => String(p.id)));
  const resultado = new Map();

  entrantes.forEach((data) => {
    const id = String(data.id);
    const prev = baseMap.get(id);
    if (!prev) {
      maxTs += 1;
      resultado.set(id, { ...data, _ts: maxTs, _eliminado: false });
      return;
    }
    if (prev._eliminado || !iguales(limpiar(prev), data)) {
      maxTs += 1;
      resultado.set(id, { ...data, _ts: maxTs, _eliminado: false });
    } else {
      resultado.set(id, { ...prev, ...data, _ts: prev._ts, _eliminado: false });
    }
  });

  base.forEach((prev) => {
    const id = String(prev.id);
    if (idsEntrantes.has(id)) return;
    if (prev._eliminado) {
      resultado.set(id, prev);
      return;
    }
    // Solo marcamos como eliminado lo que este dispositivo ya conocía.
    // Lo que vino solo de la nube y el usuario aún no había cargado se conserva.
    if (anteriorMap.has(id)) {
      maxTs += 1;
      resultado.set(id, { id: prev.id, _ts: maxTs, _eliminado: true });
    } else {
      resultado.set(id, prev);
    }
  });

  return [...resultado.values()].sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
}

// Guarda la lista de pendientes en el dispositivo y la sincroniza con la nube.
// Avisa a la pantalla de Entregas para que actualice el listado
// (los pendientes con lugar de entrega se muestran allí).
export function guardarPendientesGuardados(lista) {
  const full = prepararCambiosLocales(lista);
  guardarLocalFull(full);
  ultimaNubeFull = full;
  const maxTs = full.reduce((m, p) => Math.max(m, p._ts || 0), 0);
  subirPendientesCloud(full, maxTs);
}

// Trae la nube, la fusiona cliente por cliente con lo local, guarda el resultado
// y sube a la nube solo si hace falta. Devuelve la lista activa para la pantalla.
export async function sincronizarPendientesCloud() {
  try { await colaSubida; } catch { /* ignorar */ }
  const localFull = leerPendientesLocalFull();
  try {
    const r = await api.get('/api/pendientes');
    const cloudRaw = Array.isArray(r && r.pendientes) ? r.pendientes : [];
    const cloudFull = cloudRaw.map(normalizarEntrada);
    if (cloudFull.length) ultimaNubeFull = cloudFull;

    const fusionada = fusionarListas(localFull, cloudFull);
    const cambioNube = cloudFull.length === 0
      ? fusionada.some((p) => !p._eliminado)
      : !iguales(fusionada, cloudFull);

    if (!iguales(fusionada, localFull)) {
      guardarLocalFull(fusionada);
    }
    ultimaNubeFull = fusionada;
    if (cambioNube) {
      const maxTs = fusionada.reduce((m, p) => Math.max(m, p._ts || 0), 0);
      subirPendientesCloud(fusionada, maxTs);
    }
    const activa = fusionada.filter((p) => !p._eliminado).map(limpiar);
    return { lista: activa, origen: cloudFull.length ? 'nube' : 'local' };
  } catch (e) {
    console.warn('No se pudieron leer los pendientes de la nube:', e && e.message);
    const activa = localFull.filter((p) => !p._eliminado).map(limpiar);
    return { lista: activa, origen: 'local' };
  }
}

// Actualiza un pendiente guardado por id (por ejemplo, al marcarlo como Entregado
// desde el listado de entregas).
export function actualizarPendienteGuardado(id, cambios) {
  const lista = leerPendientesGuardados();
  const nueva = lista.map((p) => (String(p.id) === String(id) ? { ...p, ...(cambios || {}) } : p));
  guardarPendientesGuardados(nueva);
  return nueva;
}
