import {Link,NavLink,Outlet,useLocation} from 'react-router-dom'
import {useEffect} from 'react'
import {Car,ClipboardList,UserRound,ArrowLeft} from 'lucide-react'
import {usesMocks} from '../api'
import Art from './Art'
const roles=[['Guest','/guest',UserRound],['Coordinator','/coordinator',ClipboardList],['Driver','/driver/C1',Car]]
export default function AppShell(){
 const {pathname}=useLocation()
 useEffect(()=>{window.scrollTo(0,0);const role=roles.find(([,url])=>pathname.split('/')[1]===url.split('/')[1]);document.title=(role?.[0]||'Lost in the fog')+' · Lene Aa Rahe Hain'},[pathname])
 return <div className="app-shell"><Link className="skip-link" to="#main">Skip to content</Link><header className="site-header"><div className="header-inner"><NavLink className="brand" to="/"><img src="/favicon.svg" width="36" height="36" alt=""/><strong>Lene Aa Rahe Hain</strong></NavLink><nav className="roles" aria-label="Role views">{roles.map(([name,url,Icon])=><NavLink key={url} to={url} className={pathname.startsWith('/'+url.split('/')[1])?'active':''}><Icon size={18}/>{name}</NavLink>)}</nav><NavLink className="home-link" to="/"><ArrowLeft size={15}/>Home</NavLink>{usesMocks&&<small>Sample mode</small>}</div></header><Outlet/><footer className="site-footer"><Art name="vines-top"/><span>Lene Aa Rahe Hain · Fog-proof wedding pickups</span></footer></div>
}
