import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { bootRuntime } from './engine/react/instances';
import './styles/globals.css';

bootRuntime();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
