import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import StyleLab from './lab/StyleLab'
import './index.css'

const lab = new URLSearchParams(window.location.search).has('lab')

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {lab ? <StyleLab /> : <App />}
  </React.StrictMode>
)
