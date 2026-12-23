import {DatabaseSync} from 'node:sqlite'
export const db=new DatabaseSync(process.env.DB_PATH||':memory:')
export const DB={batch:q=>q.map(s=>s.run()),prepare(s){
let stmt=db.prepare(s),args=[]
return {bind(...a){args=a;return this},first:()=>stmt.get(...args),all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args)})}
}}
