/** Per-frame DOM helpers. Writing textContent or a data attribute with an
 * unchanged value still mutates the DOM (and can invalidate style/layout), so
 * the render loop only writes when the value actually changes. Element lookups
 * are cached and re-resolved if the element was replaced. */
const elements=new Map<string,HTMLElement>();
export function byId<T extends HTMLElement=HTMLElement>(id:string):T{
 let element=elements.get(id);
 if(!element||!element.isConnected){element=document.getElementById(id)??undefined;if(!element)throw new Error(`Missing #${id}`);elements.set(id,element);}
 return element as T;
}
export function setText(element:Node,text:string){if(element.textContent!==text)element.textContent=text;}
export function setData(element:HTMLElement,key:string,value:string){if(element.dataset[key]!==value)element.dataset[key]=value;}
