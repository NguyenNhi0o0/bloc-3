require('dotenv').config({ quiet: true });
const assert = require('node:assert/strict');
const db = require('./services/database');
const base = 'http://127.0.0.1:3000/api';
const suffix = Date.now();
const ids = [];
const books = [];
const payload = { name:'Recette', prenom:'Bloc', password:'Temporary-Recette-18' };
async function call(path, method='GET', value, cookie) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (value) headers['Content-Type'] = 'application/json';
    const response = await fetch(base + path, { method, headers, body: value && JSON.stringify(value) });
    return { status:response.status, data:response.headers.get('content-type')?.includes('application/json') ? await response.json() : await response.text(),
        cookie:response.headers.get('set-cookie') };
}
async function account(label, requestedRole) {
    const email = label + suffix + '@example.com';
    assert.equal((await call('/users/register','POST',{ ...payload,email,role:requestedRole })).status,201);
    const login = await call('/users/login','POST',{email,password:payload.password});
    assert.equal(login.status,200);
    ids.push(login.data.user.id);
    assert.equal(login.data.user.role,'utilisateur');
    return {id:login.data.user.id,cookie:login.cookie.split(';')[0]};
}
const formatter = new Intl.DateTimeFormat('fr-CA',{timeZone:'Europe/Paris', year:'numeric', month:'2-digit', day:'2-digit'});
const parts = Object.fromEntries(formatter.formatToParts().map(({type,value})=>[type,value]));
const now = Date.parse([parts.year,parts.month,parts.day].join('-')+'T00:00:00Z');
const day = delta => new Date(now+delta*86400000).toISOString().slice(0,10);
async function book() {
    const [result] = await db.execute("INSERT INTO livres (titre,auteur,date_publication,isbn,description,photo_url) VALUES ('Recette','XYZ','2026-01-01','1234567890123','Recette','https://example.com/image.png')");
    books.push(result.insertId);
    return result.insertId;
}
(async () => {
    const a=await account('a','admin'), b=await account('b');
    const bookId=await book();
    assert.equal((await call('/loans','GET')).status,401);
    assert.equal((await call('/loans','POST',{bookId,dueDate:day(31)},a.cookie)).status,400);
    assert.equal((await call('/loans','POST',{bookId,dueDate:'2026-02-31'},a.cookie)).status,400);
    assert.equal((await call('/books/'+bookId,'PUT',{status:'disponible'},a.cookie)).status,403);
    assert.equal((await call('/users/'+b.id,'GET',null,a.cookie)).status,403);
    const own=await call('/users/'+a.id,'GET',null,a.cookie);
    assert.equal(own.status,200);
    assert.equal('mot_de_passe' in own.data[0],false);
    const both = await Promise.all([a,b].map(user=>call('/loans','POST',{bookId,dueDate:day(30)},user.cookie)));
    assert.deepEqual(both.map(result=>result.status).sort(),[201,409]);
    const winner=both[0].status===201?a:b, other=winner===a?b:a;
    const history=await call('/loans','GET',null,winner.cookie);
    assert.equal(history.data.length,1);
    assert.equal(history.data[0].date_retour_prevue,day(30));
    assert.deepEqual((await call('/loans','GET',null,other.cookie)).data,[]);
    const id=history.data[0].id_emprunt, ret='/loans/'+id+'/return';
    assert.equal((await call(ret,'POST',null,other.cookie)).status,403);
    assert.equal((await call('/books/'+bookId)).data[0].statut,'emprunté');
    assert.equal((await call(ret,'POST',null,winner.cookie)).status,204);
    assert.equal((await call(ret,'POST',null,winner.cookie)).status,409);
    assert.equal((await call('/books/'+bookId)).data[0].statut,'disponible');
    assert.equal((await call('/loans','POST',{bookId,dueDate:day(5)},other.cookie)).status,201);
    const [[count]]=await db.execute('SELECT COUNT(*) AS n FROM emprunts WHERE id_livre = ? AND date_retour_effective IS NULL',[bookId]);
    assert.equal(count.n,1);
    const fixtures = [];
    for (const [age, returned] of [[30,false],[31,false],[32,true]]) {
        const fixture = await book();
        const [result] = await db.execute('INSERT INTO emprunts (id_livre,id_utilisateur,date_emprunt,date_retour_prevue,date_retour_effective) VALUES (?,?,?,?,?)',[fixture,a.id,day(-age),day(-age+8),returned?day(-2):null]);
        fixtures.push(result.insertId);
    }
    const rows=(await call('/loans','GET',null,a.cookie)).data;
    assert.deepEqual(fixtures.map(id=>rows.find(row=>row.id_emprunt===id).rappel),[0,1,0]);
    assert.match((await call('/logout','POST',null,a.cookie)).cookie,/token=;/);
    console.log('PASS auth, role, privacy, date limits, 201/409 concurrency, private history, 403 ownership, 204 return, 409 duplicate return, availability, 30/31/returned and logout');
})().catch(error=>{console.error(error);process.exitCode=1;}).finally(async()=>{
    try {
        for(const id of ids) await db.execute('DELETE FROM emprunts WHERE id_utilisateur=?',[id]);
        for(const id of ids) await db.execute('DELETE FROM utilisateurs WHERE id=?',[id]);
        for(const id of books) await db.execute('DELETE FROM livres WHERE id=?',[id]);
    } finally { await db.end(); }
});
