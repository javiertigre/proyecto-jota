import { useEffect, useState } from 'react';
import { api } from './api.js';
import Login from './components/Login.jsx';
import RegistroProducto from './components/RegistroProducto.jsx';
import Fardos from './components/Fardos.jsx';
import Clientes from './components/Clientes.jsx';
import Buses from './components/Buses.jsx';
import Ubicaciones from './components/Ubicaciones.jsx';
import Entregas from './components/Entregas.jsx';
import Cuentas from './components/Cuentas.jsx';
import SolicitudesEntrega from './components/SolicitudesEntrega.jsx';
import Ventas from './components/Ventas.jsx';
import ReporteVentas from './components/ReporteVentas.jsx';
import Analisis from './components/Analisis.jsx';
import Dinamicas from './components/Dinamicas.jsx';
import Productos from './components/Productos.jsx';
import Destinos from './components/Destinos.jsx';
import Cuadre from './components/Cuadre.jsx';
import SplashBienvenida from './components/SplashBienvenida.jsx';

// Pestaña inicial según tipo de usuario
function tabInicial(rol) {
  if (rol === 'entregas') return 'entregas';
  return 'registro';
}

// El catálogo público se abre con un link especial: ?catalogo=1 o #productos
function esCatalogoPublico() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.has('catalogo') || params.has('productos')) return true;
    const hash = window.location.hash.replace(/^#/, '').toLowerCase();
    return hash === 'catalogo' || hash === 'productos';
  } catch {
    return false;
  }
}

export default function App() {
  const [sesion, setSesion] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [authError, setAuthError] = useState(null);
  const [mostrarBienvenida, setMostrarBienvenida] = useState(true);
  const [tab, setTab] = useState('registro');
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [navAbierto, setNavAbierto] = useState(false);
  const [fardos, setFardos] = useState([]);
  const [productos, setProductos] = useState([]);
  const [fardoSel, setFardoSel] = useState('');
  const [msg, setMsg] = useState(null);
  const [esAdminCatalogo, setEsAdminCatalogo] = useState(false);

  const avisar = (tipo, texto) => {
    setMsg({ tipo, texto });
    setTimeout(() => setMsg(null), 4000);
  };

  const modoPublico = esCatalogoPublico();

  const cargarDatos = async (silencioso = false) => {
    try {
      const [rf, rp] = await Promise.all([api.get('/api/fardos'), api.get('/api/productos')]);
      setFardos(rf.fardos);
      setProductos(rp.productos);
    } catch (err) {
      if (!silencioso) avisar('error', err.message);
    }
  };

  const obtenerRol = (usr, prof) => {
    const email = String(usr?.email || '').toLowerCase();
    if (email.includes('javier') || email.includes('admin')) return 'admin';
    return prof?.rol || 'admin';
  };

  useEffect(() => {
    if (esCatalogoPublico()) {
      setCargando(false);
      // Si hay una sesión de administrador iniciada, habilitar la subida de
      // productos directamente desde el catálogo público (web y celular).
      api.get('/api/me')
        .then((me) => {
          const rol = obtenerRol(me.user, me.profile);
          if (rol === 'admin') setEsAdminCatalogo(true);
        })
        .catch(() => { /* visitante público: sin sesión */ });
      return;
    }
    api.get('/api/me')
      .then((me) => {
        setSesion(me);
        setTab(tabInicial(obtenerRol(me.user, me.profile)));
        cargarDatos();
      })
      .catch((err) => {
        setSesion(null);
        // Si había una sesión pero la cuenta no está autorizada, mostrar el aviso en el Login.
        if (err && err.message && err.message !== 'No autenticado.') setAuthError(err.message);
      })
      .finally(() => setCargando(false));
  }, []);

  // Actualización automática: recarga fardos/productos cada 15s y al volver a la pestaña
  useEffect(() => {
    if (!sesion) return;
    const id = setInterval(() => cargarDatos(true), 15000);
    const alVolver = () => { if (document.visibilityState === 'visible') cargarDatos(true); };
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('focus', alVolver);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('focus', alVolver);
    };
  }, [sesion]);

  const salir = async () => {
    await api.post('/api/logout', {});
    setSesion(null);
    setAuthError(null);
    setTab('registro');
    setMostrarBienvenida(true);
  };

  if (modoPublico) {
    return (
      <div className="catalogo-publico">
        <div className="app catalogo-app">
          {msg && (
            <div className="aviso-flotante" role="status" aria-live="polite">
              <p className={msg.tipo === 'exito' ? 'success' : 'error'}>{msg.texto}</p>
            </div>
          )}
          <Productos esAdmin={esAdminCatalogo} avisar={avisar} modoPublico />
        </div>
      </div>
    );
  }

  if (mostrarBienvenida) {
    return (
      <SplashBienvenida
        onDone={() => {
          if (sesion) {
            const r = obtenerRol(sesion.user, sesion.profile);
            setTab(r === 'entregas' ? 'entregas' : 'registro');
          } else {
            setTab('registro');
          }
          setMostrarBienvenida(false);
        }}
      />
    );
  }

  if (cargando) return <div className="app"><p>Cargando...</p></div>;
  if (!sesion) return <div className="app"><Login mensajeInicial={authError} onAuth={(me) => { setAuthError(null); setSesion(me); setTab(tabInicial(obtenerRol(me.user, me.profile))); cargarDatos(); }} /></div>;

  // Tipo de usuario: admin (todo), registro (solo Registro), entregas (solo Entregas)
  const rol = obtenerRol(sesion.user, sesion.profile);
  const esAdmin = rol === 'admin';
  const puede = (t) => esAdmin || (rol === 'registro' && t === 'registro') || (rol === 'entregas' && t === 'entregas');

  const enConfig = ['config', 'fardos', 'clientes', 'buses', 'destinos', 'ubicaciones', 'lugares_entrega', 'cuentas', 'dinamicas', 'cuadre'].includes(tab);
  const irTab = (t) => {
    setTab(t);
    setMenuAbierto(false);
    setNavAbierto(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const elegirConfig = (opcion) => {
    if (opcion === 'registro') irTab('fardos');
    if (opcion === 'cuadre') irTab('cuadre');
    if (opcion === 'clientes') irTab('clientes');
    if (opcion === 'buses') irTab('buses');
    if (opcion === 'destinos') irTab('destinos');
    if (opcion === 'ubicaciones') irTab('ubicaciones');
    if (opcion === 'lugares_entrega') irTab('lugares_entrega');
    if (opcion === 'cuentas') irTab('cuentas');
    if (opcion === 'dinamicas') irTab('dinamicas');
  };

  const nombre = sesion.profile?.full_name || sesion.user?.email;

  return (
    <div className={'app' + (tab === 'productos' ? ' app-catalogo' : '')} onClick={() => { setMenuAbierto(false); setNavAbierto(false); }}>
      <div className="topbar">
        <button className="hamburger" aria-label="Menú" onClick={(e) => { e.stopPropagation(); setNavAbierto(!navAbierto); setMenuAbierto(false); }}>☰</button>
        <div className="brand">
          <div className="logo" title="JC"><img src="/JC.jpeg" alt="JC" /></div>
          <div className="brand-name">Capricornio<small>Detalles · JC</small></div>
        </div>
        <div className={'tabs' + (navAbierto ? ' open' : '')} onClick={(e) => e.stopPropagation()}>
          {esAdmin && (
          <div className="dropdown">
            <button
              className={'tab-btn' + (enConfig ? ' active' : '')}
              onClick={() => {
                setTab('config');
                setMenuAbierto(!menuAbierto);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              ⚙️ Configuración ▾
            </button>
            <div className={'dropdown-list' + (menuAbierto ? ' open' : '')}>
              <button onClick={() => elegirConfig('registro')}>📦 Registro de Fardos</button>
              <button onClick={() => elegirConfig('cuadre')}>💵 Cuadre</button>
              <button onClick={() => elegirConfig('clientes')}>👥 Registro de Clientes</button>
              <button onClick={() => elegirConfig('buses')}>🚌 Registro de Buses</button>
              <button onClick={() => elegirConfig('destinos')}>🗺️ Registro de Destinos</button>
              <button onClick={() => elegirConfig('ubicaciones')}>📍 Ubicación del Producto</button>
              <button onClick={() => elegirConfig('lugares_entrega')}>🚚 Lugares de Entrega</button>
              <button onClick={() => elegirConfig('cuentas')}>🔑 Administrar Cuentas</button>
              <button onClick={() => elegirConfig('dinamicas')}>🎯 Dinámicas</button>
            </div>
          </div>
          )}
          {puede('registro') && <button className={'tab-btn' + (tab === 'registro' ? ' active' : '')} onClick={() => irTab('registro')}>📦 Registro</button>}
          {esAdmin && <button className={'tab-btn' + (tab === 'ventas' ? ' active' : '')} onClick={() => irTab('ventas')}>💰 Ventas</button>}
          {puede('entregas') && <button className={'tab-btn' + (tab === 'entregas' ? ' active' : '')} onClick={() => irTab('entregas')}>🚚 Entregas</button>}
          {esAdmin && <button className={'tab-btn' + (tab === 'reportes' ? ' active' : '')} onClick={() => irTab('reportes')}>📊 Reportes</button>}
          {esAdmin && <button className={'tab-btn' + (tab === 'analisis' ? ' active' : '')} onClick={() => irTab('analisis')}>📈 Análisis</button>}
          <button className={'tab-btn' + (tab === 'productos' ? ' active' : '')} onClick={() => irTab('productos')}>🛍️ Productos</button>
        </div>
        <div className="userbox">
          <div><strong>{nombre}</strong></div>
          <button className="btn-logout" onClick={salir}>Cerrar sesión</button>
        </div>
      </div>

      {msg && (
        <div className="aviso-flotante" role="status" aria-live="polite">
          <p className={msg.tipo === 'exito' ? 'success' : 'error'}>{msg.texto}</p>
        </div>
      )}

      {esAdmin && tab === 'config' && (
        <div className="card">
          <h2>⚙️ Configuración</h2>
          <p className="hint">Selecciona un módulo para administrar.</p>
          <div className="config-grid">
            <button onClick={() => elegirConfig('registro')}>📦 Registro de Fardos</button>
            <button onClick={() => elegirConfig('cuadre')}>💵 Cuadre</button>
            <button onClick={() => elegirConfig('clientes')}>👥 Registro de Clientes</button>
            <button onClick={() => elegirConfig('buses')}>🚌 Registro de Buses</button>
            <button onClick={() => elegirConfig('destinos')}>🗺️ Registro de Destinos</button>
            <button onClick={() => elegirConfig('ubicaciones')}>📍 Ubicación del Producto</button>
            <button onClick={() => elegirConfig('lugares_entrega')}>🚚 Lugares de Entrega</button>
            <button onClick={() => elegirConfig('cuentas')}>🔑 Administrar Cuentas</button>
            <button onClick={() => elegirConfig('dinamicas')}>🎯 Dinámicas</button>
          </div>
        </div>
      )}

      {esAdmin && tab === 'cuadre' && (
        <Cuadre avisar={avisar} />
      )}

      {esAdmin && tab === 'fardos' && (
        <Fardos fardos={fardos} recargar={cargarDatos} avisar={avisar} />
      )}

      {esAdmin && tab === 'clientes' && (
        <Clientes avisar={avisar} />
      )}

      {esAdmin && tab === 'buses' && (
        <Buses avisar={avisar} />
      )}

      {esAdmin && tab === 'destinos' && (
        <Destinos avisar={avisar} />
      )}

      {esAdmin && tab === 'ubicaciones' && (
        <Ubicaciones avisar={avisar} />
      )}

      {esAdmin && tab === 'lugares_entrega' && (
        <Entregas avisar={avisar} />
      )}

      {esAdmin && tab === 'cuentas' && (
        <Cuentas avisar={avisar} />
      )}

      {esAdmin && tab === 'dinamicas' && (
        <Dinamicas avisar={avisar} />
      )}

      {puede('registro') && tab === 'registro' && (
        <RegistroProducto
          fardos={fardos}
          productos={productos}
          fardoSel={fardoSel}
          setFardoSel={setFardoSel}
          recargar={cargarDatos}
          avisar={avisar}
        />
      )}

      {esAdmin && tab === 'ventas' && (
        <Ventas fardos={fardos} avisar={avisar} />
      )}

      {puede('entregas') && tab === 'entregas' && (
        <SolicitudesEntrega avisar={avisar} />
      )}

      {esAdmin && tab === 'reportes' && (
        <ReporteVentas avisar={avisar} />
      )}

      {esAdmin && tab === 'analisis' && (
        <Analisis fardos={fardos} avisar={avisar} />
      )}

      {tab === 'productos' && (
        <Productos esAdmin={esAdmin} avisar={avisar} modoPublico />
      )}

      {/* Navegación inferior para celular */}
      <nav className="bottom-nav" onClick={(e) => e.stopPropagation()}>
        <div className="bottom-nav-inner">
          {esAdmin && (
            <button className={enConfig ? 'active' : ''} onClick={() => irTab('config')}>
              <span className="ico">⚙️</span>Config
            </button>
          )}
          {puede('registro') && (
            <button className={tab === 'registro' ? 'active' : ''} onClick={() => irTab('registro')}>
              <span className="ico">📦</span>Registro
            </button>
          )}
          {esAdmin && (
            <button className={tab === 'ventas' ? 'active' : ''} onClick={() => irTab('ventas')}>
              <span className="ico">💰</span>Ventas
            </button>
          )}
          {puede('entregas') && (
            <button className={tab === 'entregas' ? 'active' : ''} onClick={() => irTab('entregas')}>
              <span className="ico">🚚</span>Entregas
            </button>
          )}
          {esAdmin && (
            <button className={tab === 'reportes' ? 'active' : ''} onClick={() => irTab('reportes')}>
              <span className="ico">📊</span>Reportes
            </button>
          )}
          {esAdmin && (
            <button className={tab === 'analisis' ? 'active' : ''} onClick={() => irTab('analisis')}>
              <span className="ico">📈</span>Análisis
            </button>
          )}
          <button className={tab === 'productos' ? 'active' : ''} onClick={() => irTab('productos')}>
            <span className="ico">🛍️</span>Productos
          </button>
        </div>
      </nav>
    </div>
  );
}
