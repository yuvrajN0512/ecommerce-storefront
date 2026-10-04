import {createContext,useContext} from 'react';
import type {Account} from '../../services/account';

export type AccountState={
 account:Account|null;
 ready:boolean;
 busy:boolean;
 error:string;
 // Google navigates away; email/password completes on this page.
 signIn:()=>Promise<null>;
 signInEmail:(email:string,password:string)=>Promise<Account>;
 signOut:()=>Promise<void>;
};

/** Who is signed in, shared rather than fetched twice.
 *  The header shows it and checkout depends on it, and two components asking
 *  the session endpoint separately could briefly disagree about the answer. */
const AccountContext=createContext<AccountState|null>(null);

export const AccountProvider=AccountContext.Provider;

export function useAccountContext(){
 const state=useContext(AccountContext);
 if(!state)throw new Error('useAccountContext must be used inside AccountProvider');
 return state;
}
