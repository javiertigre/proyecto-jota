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
// Clave donde se guarda la fecha/hora del último cambio local (para saber si es más nuevo que la nube).
export const CLAVE_PENDIENTES_TS = 'jota_pendientes_actualizado_en';
// Marca si este dispositivo tiene cambios que todavía no llegaron a la nube.
export const CLAVE_PENDIENTES_SUBIR = 'jota_pendientes_cambios_sin_subir';

// Devuelve la lista de pendientes guardada en el navegador (o [] si no hay / está dañada).
export function leerPendientesGuardados() {
  try {
    const raw = localStorage.getItem(CLAVE_PENDIENTES_LS);
    if (!raw) return [];
    const data = JSON.parse(raw);
    if (Array.isArray(data)) return data.filter((x) => x && typeof x === 'object');
  } catch { /* ignorar */ }
  return [];
}

export function leerPendientesActualizadoEn() {
  try {
    return Number(localStorage.getItem(CLAVE_PENDIENTES_TS)) || 0;
  } catch {
    return 0;
  }
}

export function leerPendientesSinSubir() {
  try {
    return localStorage.getItem(CLAVE_PENDIENTES_SUBIR) === '1';
  } catch {
    return false;
  }
}

function marcarPendientesSinSubir(valor) {
  try {
    if (valor) localStorage.setItem(CLAVE_PENDIENTES_SUBIR, '1');
    else localStorage.removeItem(CLAVE_PENDIENTES_SUBIR);
  } catch { /* sin almacenamiento */ }
}

// Guarda la lista de pendientes solo en este dispositivo y avisa a las pantallas.
export function guardarPendientesLocal(lista, actualizadoEn) {
  const tieneTs = actualizadoEn !== undefined && actualizadoEn !== null && actualizadoEn !== '';
  const ts = tieneTs ? (Number(actualizadoEn) || 0) : Date.now();
  try {
    localStorage.setItem(CLAVE_PENDIENTES_LS, JSON.stringify(lista || []));
    localStorage.setItem(CLAVE_PENDIENTES_TS, String(ts));
  } catch { /* sin almacenamiento */ }
  try {
    window.dispatchEvent(new CustomEvent('jota-pendientes-actualizados'));
  } catch { /* sin window */ }
}

// Cola de subida: evita que dos guardados rápidos se suban en desorden y uno viejo
// pise al más reciente en la nube. Si llegan varios cambios seguidos, solo sube el último.
let colaSubida = Promise.resolve();
let pendientePorSubir = null;
let subidaFallida = false;

// Sube la lista completa de pendientes a la nube (para compartirla entre dispositivos).
export function subirPendientesCloud(lista, actualizadoEn) {
  pendientePorSubir = {
    pendientes: Array.isArray(lista) ? lista : [],
    actualizadoEn: Number(actualizadoEn) || Date.now()
  };
  colaSubida = colaSubida.then(async () => {
    const datos = pendientePorSubir;
    if (!datos) return !subidaFallida;
    pendientePorSubir = null;
    try {
      await api.put('/api/pendientes', datos);
      subidaFallida = false;
      // Solo quitar la marca si no quedó otro cambio esperando subir.
      if (!pendientePorSubir) marcarPendientesSinSubir(false);
      return true;
    } catch (e) {
      subidaFallida = true;
      console.warn('No se pudieron sincronizar los pendientes en la nube:', e && e.message);
      return false;
    }
  }).catch(() => false);
  return colaSubida;
}

// Guarda la lista de pendientes en el dispositivo y la sincroniza con la nube.
// Avisa a la pantalla de Entregas para que actualice el listado
// (los pendientes con lugar de entrega se muestran allí).
export function guardarPendientesGuardados(lista) {
  // Versión lógica (no depende del reloj de la computadora/celular).
  const ts = Math.max(leerPendientesActualizadoEn() + 1, 1);
  guardarPendientesLocal(lista, ts);
  marcarPendientesSinSubir(true);
  subirPendientesCloud(lista, ts);
}

const contarAsignados = (lista) => (Array.isArray(lista) ? lista : [])
  .filter((p) => String(p && p.lugarEntrega || '').trim()).length;

// Trae los pendientes de la nube. Si aún no existen en la nube, sube la lista local.
// Si este dispositivo tiene cambios sin subir, conserva lo local y lo vuelve a subir.
// Devuelve { lista, origen: 'nube' | 'local' }.
export async function sincronizarPendientesCloud(listaLocal) {
  try { await colaSubida; } catch { /* ignorar */ }
  const guardada = leerPendientesGuardados();
  const local = Array.isArray(listaLocal) ? listaLocal : guardada;
  const localTs = leerPendientesActualizadoEn();
  const sinSubir = leerPendientesSinSubir();
  try {
    const r = await api.get('/api/pendientes');
    const cloud = Array.isArray(r && r.pendientes) ? r.pendientes : null;
    const cloudTs = Number(r && r.actualizadoEn) || 0;
    if (cloud && cloud.length) {
      // Los cambios locales sin subir siempre mandan. Si no hay cambios locales,
      // la nube manda aunque el reloj de este equipo esté adelantado o atrasado.
      const legacyLocalMejor = !cloudTs && !localTs && contarAsignados(local) > contarAsignados(cloud);
      const localMasNuevo = local.length && (sinSubir || legacyLocalMejor);
      if (localMasNuevo) {
        const ts = Math.max(cloudTs + 1, localTs + 1, 1);
        guardarPendientesLocal(local, ts);
        marcarPendientesSinSubir(true);
        subirPendientesCloud(local, ts);
        return { lista: local, origen: 'local' };
      }
      guardarPendientesLocal(cloud, cloudTs);
      marcarPendientesSinSubir(false);
      return { lista: cloud, origen: 'nube' };
    }
    if (local.length) {
      const ts = Math.max(localTs + 1, 1);
      guardarPendientesLocal(local, ts);
      marcarPendientesSinSubir(true);
      subirPendientesCloud(local, ts);
    }
    return { lista: local, origen: 'local' };
  } catch (e) {
    console.warn('No se pudieron leer los pendientes de la nube:', e && e.message);
    return { lista: local, origen: 'local' };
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
