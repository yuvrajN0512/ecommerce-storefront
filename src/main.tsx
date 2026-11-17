import React from 'react';
import ReactDOM from 'react-dom/client';
import {BrowserRouter} from 'react-router-dom';
import App from './App.tsx';
import {AdminApp} from './AdminApp.tsx';
import {useStoreDetails} from './hooks/useStoreDetails';
import './styles.css';
import './storefront.css';
function Favicon(){const details=useStoreDetails();React.useEffect(()=>{let icon=document.querySelector<HTMLLinkElement>('link[rel="icon"]');if(!details)return;if(!details.favicon_url){icon?.remove();return}if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.appendChild(icon)}icon.href=details.favicon_url},[details]);return null}
if(window.location.pathname.startsWith('/staff'))document.title='3D Evolution Admin | Store operations';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><Favicon/><BrowserRouter>{window.location.pathname.startsWith('/staff')?<AdminApp/>:<App/>}</BrowserRouter></React.StrictMode>);
