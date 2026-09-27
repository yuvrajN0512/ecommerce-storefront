import React from 'react';
import ReactDOM from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import App from './App.tsx';
import {AdminApp} from './AdminApp.tsx';
import './styles.css';
import './storefront.css';
if(window.location.pathname.startsWith('/staff'))document.title='3D Evolution Admin | Store operations';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter>{window.location.pathname.startsWith('/staff')?<AdminApp/>:<App/>}</BrowserRouter></React.StrictMode>);
