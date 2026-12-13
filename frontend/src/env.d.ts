/// <reference types="vite/client" />
interface Window {
  turnstile?: {render:(element:HTMLElement,options:{sitekey:string;action:string;callback:(token:string)=>void})=>string;reset:(id:string)=>void};
}
