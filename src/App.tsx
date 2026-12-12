import './App.css'
import { useMenu } from './hooks/useMenu.js'
import { MenuPage } from './pages/MenuPage.jsx'

/**
 * App — raíz de la WebApp.
 * Toda la identidad del negocio viene de src/config/store.config.js y los
 * tokens visuales de App.css (:root). Cambiar esos dos puntos basta para
 * reutilizar el proyecto con otra marca.
 *
 * El comando de build incluye `tsc -b` (scaffold original de Vite); este
 * archivo es .tsx para mantener la entrada tipada y sin errores de tsc.
 */
function App() {
  const menu = useMenu()

  if (!menu.data) {
    return (
      <div className="app-shell">
        {menu.error ? <p role="alert">No se pudo cargar el menú: {menu.error}</p> : null}
      </div>
    )
  }

  return (
    <div className="app-shell">
      <MenuPage menu={menu.data} />
    </div>
  )
}

export default App;
