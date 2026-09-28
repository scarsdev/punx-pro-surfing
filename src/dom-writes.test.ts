import test from 'node:test';
import assert from 'node:assert/strict';
import {setData,setText} from './dom-writes';
test('setText and setData skip writes when the value is unchanged',()=>{
 let textWrites=0,dataWrites=0,text='a';const data:Record<string,string>={};
 const node={get textContent(){return text;},set textContent(v:string){textWrites++;text=v;}} as unknown as Node;
 const element={dataset:new Proxy(data,{set(t,k,v){dataWrites++;t[k as string]=v;return true;}})} as unknown as HTMLElement;
 setText(node,'a');setText(node,'b');setText(node,'b');assert.equal(text,'b');assert.equal(textWrites,1);
 setData(element,'phase','air');setData(element,'phase','air');setData(element,'phase','grounded');assert.equal(data.phase,'grounded');assert.equal(dataWrites,2);
});
