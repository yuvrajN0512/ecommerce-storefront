import {useCallback,useEffect,useState} from 'react';
import {ShieldCheck,WarningCircle} from '@phosphor-icons/react';

type Api=<T>(path:string,method?:string,body?:unknown)=>Promise<T>;
type Catalogue={
 groups:{key:string;label:string;permissions:{code:string;label:string;help:string}[]}[];
 roles:{key:string;label:string;description:string;permissions:string[]}[];
};
type Member={id:number;username:string;email:string;is_owner:boolean;role:string;permissions:string[];last_login:string|null};

/** Staff accounts and what each one may do. Mirrors what the server enforces. */
export function AdminStaffPermissions({api}:{api:Api}){
 const [catalogue,setCatalogue]=useState<Catalogue|null>(null);
 const [members,setMembers]=useState<Member[]>([]);
 const [openId,setOpenId]=useState<number|null>(null);
 const [draft,setDraft]=useState<{role:string;permissions:string[]}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');

 const load=useCallback(()=>{
  Promise.all([api<Catalogue>('permissions/'),api<Member[]>('members/')])
   .then(([list,people])=>{setCatalogue(list);setMembers(people);setError('')})
   .catch(e=>setError((e as Error).message));
 },[api]);
 useEffect(()=>{load()},[load]);

 function edit(member:Member){
  setOpenId(member.id);
  setDraft({role:member.role,permissions:[...member.permissions]});
  setNotice('');setError('');
 }
 function pickRole(role:string){
  const preset=catalogue?.roles.find(item=>item.key===role);
  // Choosing a role fills the ticks in; they stay editable afterwards.
  setDraft(current=>current&&{role,permissions:role==='custom'?current.permissions:[...(preset?.permissions||[])]});
 }
 function toggle(code:string){
  setDraft(current=>{
   if(!current)return current;
   const permissions=current.permissions.includes(code)
    ? current.permissions.filter(value=>value!==code)
    : [...current.permissions,code];
   // Hand-edited ticks are no longer that role, so say so plainly.
   const match=catalogue?.roles.find(item=>item.key!=='custom'&&sameSet(item.permissions,permissions));
   return {role:match?match.key:'custom',permissions};
  });
 }
 async function save(member:Member){
  if(!draft)return;
  setBusy(true);setError('');setNotice('');
  try{
   const updated=await api<Member>(`members/${member.id}/`,'PATCH',draft);
   setMembers(list=>list.map(row=>row.id===updated.id?updated:row));
   setOpenId(null);setDraft(null);
   setNotice(`${updated.username}'s permissions saved.`);
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 /** Remove the account. The work it did stays: stock movements keep their
  *  figures and dates and simply stop naming the person. The server refuses
  *  the owner and refuses you removing yourself. */
 async function remove(member:Member){
  if(!window.confirm(`Remove ${member.username}? They lose access immediately. This cannot be undone.`))return;
  setBusy(true);setError('');setNotice('');
  try{
   await api(`members/${member.id}/`,'DELETE');
   setMembers(list=>list.filter(row=>row.id!==member.id));
   setOpenId(null);setDraft(null);
   setNotice(`${member.username} was removed.`);
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }

 if(!catalogue)return <section className="adm-panel adm-staff">{error
  ?<><p className="adm-alert" role="alert"><WarningCircle size={18}/>{error}</p><button className="adm-primary" type="button" onClick={load}>Try again</button></>
  :<p className="adm-muted">Loading staff permissions…</p>}</section>;

 return <section className="adm-staff">
  {error&&<p className="adm-alert" role="alert"><WarningCircle size={18}/>{error}</p>}
  {notice&&<p className="adm-success" role="status">{notice}</p>}

  <div className="adm-panel">
   <div className="adm-panel-head"><h2>Users and permissions</h2><span className="adm-staff-count">{members.length} {members.length===1?'person':'people'}</span></div>
   <p className="adm-muted">Every permission here is checked on the server, so a withheld one is refused even outside this dashboard. The store owner always keeps all of them.</p>
   <div className="adm-table-wrap">
    <table className="adm-staff-table">
     <thead><tr><th>Person</th><th>Role</th><th>Access</th><th></th></tr></thead>
     <tbody>{members.map(member=><tr key={member.id}>
      <td><strong>{member.username}</strong>{member.email&&<small>{member.email}</small>}</td>
      <td>{member.is_owner?'Owner':catalogue.roles.find(role=>role.key===member.role)?.label||member.role}</td>
      <td className="adm-staff-access">{member.is_owner
       ? 'Everything'
       : `${member.permissions.length} of ${catalogue.groups.reduce((total,group)=>total+group.permissions.length,0)} permissions`}</td>
      <td className="adm-num">{member.is_owner
       ? <span className="adm-staff-locked">Cannot be changed</span>
       : <><button type="button" className="adm-link" onClick={()=>openId===member.id?setOpenId(null):edit(member)}>{openId===member.id?'Close':'Edit access'}</button>
          <button type="button" className="adm-link adm-staff-remove" disabled={busy} onClick={()=>void remove(member)}>Remove</button></>}</td>
     </tr>)}</tbody>
    </table>
   </div>
   {!members.length&&<p className="adm-muted">No staff accounts yet. Create one with <code>manage.py createsuperuser</code> or in Django admin, then set its access here.</p>}
  </div>

  {openId!==null&&draft&&(()=>{
   const member=members.find(row=>row.id===openId);
   if(!member)return null;
   return <div className="adm-panel adm-staff-editor">
    <div className="adm-panel-head"><h2>{member.username}</h2><span className="adm-staff-count">{draft.permissions.length} granted</span></div>
    <label className="adm-staff-role">Role
     <select value={draft.role} onChange={event=>pickRole(event.target.value)}>
      {catalogue.roles.map(role=><option key={role.key} value={role.key}>{role.label}</option>)}
     </select>
     <small>{catalogue.roles.find(role=>role.key===draft.role)?.description}</small>
    </label>
    {catalogue.groups.map(group=><fieldset key={group.key} className="adm-staff-group">
     <legend>{group.label}</legend>
     {group.permissions.map(permission=><label key={permission.code} className="adm-staff-permission">
      <input type="checkbox" checked={draft.permissions.includes(permission.code)} onChange={()=>toggle(permission.code)}/>
      <span><strong>{permission.label}</strong><small>{permission.help}</small></span>
     </label>)}
    </fieldset>)}
    <div className="adm-staff-actions">
     <button className="adm-primary" type="button" disabled={busy} onClick={()=>void save(member)}><ShieldCheck size={16}/> {busy?'Saving…':'Save access'}</button>
     <button type="button" className="adm-link" onClick={()=>{setOpenId(null);setDraft(null)}}>Cancel</button>
     <button type="button" className="adm-link adm-staff-remove" disabled={busy} onClick={()=>void remove(member)}>Remove this person</button>
    </div>
   </div>;
  })()}
 </section>;
}

const sameSet=(a:string[],b:string[])=>a.length===b.length&&a.every(value=>b.includes(value));
