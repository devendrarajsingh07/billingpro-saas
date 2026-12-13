import SilkScene from './components/SilkScene'
import { RouterProvider } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { ThemeProvider } from './context/ThemeContext'
import { AuthProvider } from './context/AuthContext'
import { CompanyProvider } from './context/CompanyContext'
import router from './routes/router'

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CompanyProvider>
          <div className="vision">
            <SilkScene />
            <RouterProvider router={router} />
          </div>
          <Toaster
            position="bottom-center"
            gutter={8}
            toastOptions={{
              style: {
                borderRadius: '12px',
                background: '#142244de',
                color: '#f1f5f9',
                fontSize: '13px',
                fontWeight: '500',
                fontFamily: 'Inter, sans-serif',
                border: '1px solid rgba(255,255,255,0.08)',
                boxShadow: 'none', backdropFilter: 'blur(24px)',
                padding: '12px 16px',
              },
              success: {
                iconTheme: { primary: '#22c55e', secondary: '#f1f5f9' },
                duration: 3000,
              },
              error: {
                iconTheme: { primary: '#ef4444', secondary: '#f1f5f9' },
                duration: 4500,
              },
            }}
          />
        </CompanyProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}
