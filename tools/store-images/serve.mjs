import http from 'node:http';import fs from 'node:fs';import path from 'node:path';const root=process.argv[2];
const types={'.html':'text/html','.js':'text/javascript','.otf':'font/otf','.png':'image/png'};
http.createServer((q,r)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(!fs.existsSync(f)||fs.statSync(f).isDirectory())f=root+'/index.html';r.setHeader('Content-Type',types[path.extname(f)]??'application/octet-stream');fs.createReadStream(f).pipe(r)}).listen(8099)
