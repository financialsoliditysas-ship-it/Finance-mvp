const DB='metas-preview-db';
export function openDb(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{const db=req.result;db.createObjectStore('items')};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
export async function read(key){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction('items','readonly');const req=tx.objectStore('items').get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error)})}
export async function write(key,value){const db=await openDb();return new Promise((resolve,reject)=>{const tx=db.transaction('items','readwrite');tx.objectStore('items').put(value,key);tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error)})}
