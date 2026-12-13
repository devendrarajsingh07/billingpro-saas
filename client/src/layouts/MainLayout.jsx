import { useEffect, useRef } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar'
import Topbar from './Topbar'

export default function MainLayout() {
  const drawer = useRef(null)
  const location = useLocation()
  useEffect(() => {
    drawer.current.close()
  }, [location])


  return (
    <div className="app-shell">
      <dialog ref={drawer} className="drawer" aria-label="Navigation"
        onClick={event => {
          if (event.target === drawer.current || event.target.closest('a')) drawer.current.close()
        }}>
        <Sidebar onClose={() => drawer.current.close()} />
      </dialog>
      
      {/* Main viewport */}
      <div className="app-main">
        {/* Navigation Topbar */}
        <Topbar onMenu={() => drawer.current.showModal()} />
        
        <div key={location.pathname} className="page-content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
