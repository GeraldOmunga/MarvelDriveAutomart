import { DatabaseSync, backup } from 'node:sqlite'
import { chmodSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const source=process.env.DB_PATH||(process.env.RENDER?'/var/data/market.sqlite':'market.sqlite')
const destination=process.argv[2]
if(!destination||!existsSync(source))throw Error('Provide a backup directory and an existing DB_PATH')
process.umask(0o077)
mkdirSync(destination,{recursive:true,mode:0o700})
const filename=join(destination,'marvel-'+new Date().toISOString().slice(0,10)+'-'+randomUUID()+'.sqlite')
const db=new DatabaseSync(source,{readOnly:true})
try{await backup(db,filename)}finally{db.close()}
chmodSync(filename,0o600)
const snapshot=new DatabaseSync(filename,{readOnly:true})
try{
 if(snapshot.prepare('PRAGMA integrity_check').get().integrity_check!=='ok')throw Error('Backup failed integrity check')
 console.log('Verified SQLite snapshot',filename)
}finally{snapshot.close()}
