/* Capa de datos: la UI no accede directamente a Firestore ni a localStorage. */
(function(){
'use strict';
const M=Modelo, key='agromarket_comidas_v2', session='agromarket_comidas_session';
const clone=x=>JSON.parse(JSON.stringify(x));
const uid=()=>globalThis.crypto?.randomUUID?.()||('id_'+Date.now()+'_'+Math.random().toString(36).slice(2));
const sha=async s=>{if(!globalThis.crypto?.subtle) throw Error('Abre el proyecto en localhost para usar la demo.');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))).map(b=>b.toString(16).padStart(2,'0')).join('');};
const digest=async (pass,salt)=>sha(salt+':'+pass);
const onChange=new Set();
function notify(){onChange.forEach(fn=>fn());}
function read(){return JSON.parse(localStorage.getItem(key)||'null');}
function write(s){localStorage.setItem(key,JSON.stringify(s));notify();}
const sortBy=(xs,k)=>xs.sort((a,b)=>String(a[k]||'').localeCompare(String(b[k]||''),'es'));
function active(s,id=sessionStorage.getItem(session)){const u=s.usuarios.find(u=>u.id===id);if(!u||u.activo===false)throw Error('Inicia sesión con una cuenta activa.');return u;}
function admin(s){const a=active(s);if(!M.Usuario.desde(a).puede('gestionar'))throw Error('Solo administradores.');return a;}
function profile(u){const {hash,salt,...p}=u;return p;}
async function withState(fn){const run=async()=>{const s=read();if(!s)throw Error('Demo no inicializada.');const r=await fn(s);write(s);return clone(r??null);};return navigator.locks?.request?navigator.locks.request(key,run):run();}
async function seed(){if(read())return;const demo=[['cliente','María','Estudiante'],['administrador','Alex','Administrador'],['repartidor','Diego','Repartidor']];const usuarios=await Promise.all(demo.map(async ([rol,nombre,apellido])=>{const salt=uid();return {id:rol,rol,nombre,apellido,correo:(rol==='administrador'?'admin':rol)+'@uleam.edu.ec',activo:true,salt,hash:await digest('Demo1234!',salt)};}));if(!read())write({usuarios,productos:clone(Semilla.productos),categorias:clone(Semilla.categorias),zonas_delivery:clone(Semilla.zonas),pedidos:[],movimientos_stock:Semilla.productos.filter(p=>p.stock_actual).map(p=>({id:uid(),...M.movimiento(p.id,'entrada',p.stock_actual,'administrador','Stock inicial de demostración')}))});}
function verifyRef(s,c,id){const obj=s[c].find(o=>o.id===id);if(!obj)throw Error('Registro no encontrado.');return obj;}
function fileOK(file,max=4*1024*1024){if(!file||!['image/jpeg','image/png','image/webp','image/gif'].includes(file.type)||file.size>max||file.size===0)throw Error('Selecciona una imagen JPG, PNG, WEBP o GIF de hasta 4 MB.');}
function dataURL(file){return new Promise((ok,err)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>err(Error('No se pudo leer el archivo.'));r.readAsDataURL(file);});}
const Demo={
  async init(){await seed();window.addEventListener('storage',e=>{if(e.key===key)notify();});},
  async current(){try{return profile(active(read()));}catch{return null;}},
  async login(email,password){const s=read();const u=s.usuarios.find(u=>u.correo===M.correo(email));if(!u||!u.activo||u.hash!==await digest(password,u.salt))throw Error('Correo o contraseña incorrectos, o cuenta desactivada.');sessionStorage.setItem(session,u.id);return profile(u);},
  async register(d){const fields=M.Usuario.validar(d);M.clave(d.password);const salt=uid();const u={...fields,id:uid(),rol:'cliente',activo:true,salt,hash:await digest(d.password,salt)};await withState(s=>{if(s.usuarios.some(x=>x.correo===u.correo))throw Error('El correo ya está registrado.');s.usuarios.push(u);return true;});sessionStorage.setItem(session,u.id);return profile(u);},
  async logout(){sessionStorage.removeItem(session);},
  async list(c){const s=read(),u=active(s);if(c==='pedidos')return clone(s.pedidos.filter(p=>M.Usuario.desde(u).puede('ver',p)).sort((a,b)=>b.created_at.localeCompare(a.created_at)));if(['usuarios','movimientos_stock'].includes(c)){admin(s);return clone(c==='usuarios'?s.usuarios.map(profile):s[c].slice().reverse());}if(!['productos','categorias','zonas_delivery'].includes(c))throw Error('Colección inválida.');return clone(sortBy(s[c].filter(x=>u.rol==='administrador'||x.activo!==false),'nombre'));},
  async save(c,d){return withState(s=>{const a=admin(s);if(!['productos','categorias','zonas_delivery'].includes(c))throw Error('Colección inválida.');const id=d.id||uid(),prev=s[c].find(x=>x.id===id);let datos;if(c==='productos'){datos=M.Producto.validar(d);verifyRef(s,'categorias',datos.categoria_id);const diff=datos.stock_actual-(prev?.stock_actual||0);if(diff)s.movimientos_stock.push({id:uid(),...M.movimiento(id,diff>0?'entrada':'salida',Math.abs(diff),a.id,prev?'Ajuste de inventario':'Stock inicial')});}else datos=c==='categorias'?M.categoria(d):M.zona(d);const row={...prev,...datos,id};if(prev)Object.assign(prev,row);else s[c].push(row);return row;});},
  async order(d){return withState(s=>{const u=active(s),id=uid(),p=M.Pedido.crear(d,u,s.productos,s.zonas_delivery.find(z=>z.id===d.zona_id));for(const x of p.detalles){verifyRef(s,'productos',x.producto_id).stock_actual-=x.cantidad;s.movimientos_stock.push({id:uid(),...M.movimiento(x.producto_id,'salida',x.cantidad,u.id,'Pedido '+id)});}s.pedidos.push({id,...p});return{id,...p};});},
  async transition(id,nuevo,extra){return withState(s=>{const actor=active(s),p=verifyRef(s,'pedidos',id),repartidor=s.usuarios.find(x=>x.id===extra.repartidor_id),c=new M.Pedido(p).cambiarEstado(nuevo,actor,{...extra,repartidor});if(nuevo==='cancelado'){for(const d of p.detalles){verifyRef(s,'productos',d.producto_id).stock_actual+=d.cantidad;s.movimientos_stock.push({id:uid(),...M.movimiento(d.producto_id,'entrada',d.cantidad,actor.id,'Cancelación '+id)});}}Object.assign(p,c);return p;});},
  async eta(id,min){return withState(s=>{const p=verifyRef(s,'pedidos',id);Object.assign(p,new M.Pedido(p).estimar(min,active(s)));return p;});},
  async createUser(d){const fields=M.Usuario.validar(d);M.clave(d.password);if(!M.ROLES.includes(d.rol))throw Error('Rol inválido.');const salt=uid();const u={...fields,id:uid(),rol:d.rol,activo:true,salt,hash:await digest(d.password,salt)};return withState(s=>{admin(s);if(s.usuarios.some(x=>x.correo===u.correo))throw Error('Correo registrado.');s.usuarios.push(u);return profile(u);});},
  async toggleUser(id,enabled){return withState(s=>{const a=admin(s);if(id===a.id)throw Error('No puedes desactivar tu propia cuenta.');const u=verifyRef(s,'usuarios',id);u.activo=!!enabled;return profile(u);});},
  async initial(){return withState(s=>{admin(s);for(const [c,rows] of [['categorias',Semilla.categorias],['zonas_delivery',Semilla.zonas],['productos',Semilla.productos]])for(const r of rows)if(!s[c].some(x=>x.id===r.id))s[c].push(clone(r));return true;});},
  async image(file,folder){fileOK(file);if(folder==='productos'){admin(read());return {imagen_url:await dataURL(file)};}active(read());if(file.size>700*1024)throw Error('En demo, usa un comprobante de hasta 700 KB (almacenamiento local).');return {comprobante_url:await dataURL(file),comprobante_path:null};},
  async proof(p){const u=active(read());const pedido=verifyRef(read(),'pedidos',p.id);if(!M.Usuario.desde(u).puede('ver',pedido)||u.rol==='repartidor')throw Error('Sin permiso.');return pedido.comprobante_url;},
  watch(_c,fn){onChange.add(fn);return()=>onChange.delete(fn);},
  async reset(){localStorage.removeItem(key);for(let i=localStorage.length-1;i>=0;i--){const k=localStorage.key(i);if(k?.startsWith('agro_comidas_cart_'))localStorage.removeItem(k);}sessionStorage.removeItem(session);await seed();}
};
let sdk,services;
const SDK='https://www.gstatic.com/firebasejs/12.7.0/';
const Firebase={
  async init(){const [app,auth,fire,functions,storage]=await Promise.all(['app','auth','firestore','functions','storage'].map(x=>import(SDK+'firebase-'+x+'.js')));sdk={app,auth,fire,functions,storage};const cfg=AGRO_CONFIG;const a=app.initializeApp(cfg.firebaseConfig);services={auth:auth.getAuth(a),db:fire.getFirestore(a),functions:functions.getFunctions(a,cfg.region),storage:storage.getStorage(a)};if(cfg.emulator){auth.connectAuthEmulator(services.auth,'http://127.0.0.1:9099',{disableWarnings:true});fire.connectFirestoreEmulator(services.db,'127.0.0.1',8080);functions.connectFunctionsEmulator(services.functions,'127.0.0.1',5001);storage.connectStorageEmulator(services.storage,'127.0.0.1',9199);}await services.auth.authStateReady();},
  async call(name,d={}){return (await sdk.functions.httpsCallable(services.functions,name)(d)).data;},
  async current(){const u=services.auth.currentUser;if(!u)return null;const ref=sdk.fire.doc(services.db,'usuarios',u.uid);const doc=await sdk.fire.getDoc(ref);if(!doc.exists())return null;const p={id:doc.id,...doc.data()};return p.activo===false?null:p;},
  async login(email,password){const e=M.correo(email);const result=await sdk.auth.signInWithEmailAndPassword(services.auth,e,password);let p=await this.current();if(!p&&result.user.displayName){const names=result.user.displayName.split('|');if(names.length===2){const ref = sdk.fire.doc(services.db,'usuarios',result.user.uid);
const doc = await sdk.fire.getDoc(ref);
if(!doc.exists()){
  await sdk.fire.setDoc(ref,{
    nombre:names[0],
    apellido:names[1],
    correo:result.user.email,
    rol:'cliente',
    activo:true,
    created_at:new Date().toISOString()
  });
}p=await this.current();}}if(!p){await this.logout();throw Error('Perfil no encontrado o desactivado.');}return p;},
  async register(d){const f=M.Usuario.validar(d);M.clave(d.password);if(f.nombre.includes('|')||f.apellido.includes('|'))throw Error('El nombre no puede contener |.');const result=await sdk.auth.createUserWithEmailAndPassword(services.auth,f.correo,d.password);await sdk.auth.updateProfile(result.user,{displayName:f.nombre+'|'+f.apellido});await sdk.fire.setDoc(
  sdk.fire.doc(services.db,'usuarios',result.user.uid),
  {
    nombre:f.nombre,
    apellido:f.apellido,
    correo:f.correo,
    rol:'cliente',
    activo:true,
    created_at:new Date().toISOString()
  }
);return this.current();},
  async logout(){await sdk.auth.signOut(services.auth);},
  query(c,u){const f=sdk.fire;let q=f.collection(services.db,c);if(c==='pedidos'&&u.rol==='cliente')q=f.query(q,f.where('cliente_id','==',u.id));if(c==='pedidos'&&u.rol==='repartidor')q=f.query(q,f.where('repartidor_id','==',u.id));if(['productos','categorias','zonas_delivery'].includes(c)&&u.rol!=='administrador')q=f.query(q,f.where('activo','==',true));return q;},
  async list(c){const u=await this.current();if(!u)throw Error('Sesión no válida.');const snap=await sdk.fire.getDocs(this.query(c,u));let rows=snap.docs.map(d=>({id:d.id,...d.data()}));return c==='pedidos'||c==='movimientos_stock'?rows.sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))):sortBy(rows,'nombre');},
  async save(c,d){
  const a = await this.current();

  if(!a || a.rol !== 'administrador'){
    throw Error('No tienes permisos.');
  }

  if(!['productos','categorias','zonas_delivery'].includes(c)){
    throw Error('Coleccion invalida.');
  }

  const f = sdk.fire;
  const db = services.db;
  const target = d.id
    ? f.doc(db,c,d.id)
    : f.doc(f.collection(db,c));

  return f.runTransaction(db,async tx=>{
    const snap = await tx.get(target);
    const old = snap.exists() ? snap.data() : null;
    let data;

    if(c === 'productos'){
      data = M.Producto.validar(d);

      const cat = await tx.get(
        f.doc(db,'categorias',data.categoria_id)
      );

      if(!cat.exists()){
        throw Error('Categoria inexistente.');
      }

      const diff = data.stock_actual - (old?.stock_actual || 0);

      if(diff){
        const mov = f.doc(f.collection(db,'movimientos_stock'));

        tx.set(mov,M.movimiento(
          target.id,
          diff > 0 ? 'entrada' : 'salida',
          Math.abs(diff),
          a.id,
          old ? 'Ajuste de inventario' : 'Stock inicial'
        ));
      }
    }else{
      data = c === 'categorias' ? M.categoria(d) : M.zona(d);
    }

    tx.set(target,data,{merge:true});
    return {id:target.id,...data};
  });
},async order(d){
  const u = await this.current();

  if(!u || u.rol !== 'cliente'){
    throw Error('Solo un cliente activo puede comprar.');
  }

  if(!Array.isArray(d.items) || d.items.length < 1 || d.items.length > 3){
    throw Error('Selecciona entre 1 y 3 productos diferentes.');
  }

  const f = sdk.fire;
  const db = services.db;
  const target = f.doc(f.collection(db,'pedidos'));

  return f.runTransaction(db,async tx=>{
    const productos = [];
    const refs = new Map();

    for(const item of d.items){
      const id = M.identificador(item.producto_id);
      const ref = f.doc(db,'productos',id);
      const snap = await tx.get(ref);

      if(!snap.exists()){
        throw Error('Producto no disponible.');
      }

      productos.push({...snap.data(),id:snap.id});
      refs.set(id,ref);
    }

    let zona = null;

    if(d.tipo === 'delivery'){
      const zonaId = M.identificador(d.zona_id);
      const snap = await tx.get(
        f.doc(db,'zonas_delivery',zonaId)
      );

      if(snap.exists()){
        zona = {...snap.data(),id:snap.id};
      }
    }

    if(d.forma_pago === 'transferencia'){
      if(!d.comprobante_bytes) throw Error('Adjunta el comprobante.');
      d.comprobante_path = 'comprobantes/'+target.id;
      d.comprobante_url = null;
    }

    const pedido = M.Pedido.crear(d,u,productos,zona);

    if(pedido.forma_pago === 'transferencia'){
      tx.set(f.doc(db,'comprobantes',target.id),{
        cliente_id:u.id,
        pedido_id:target.id,
        contenido:d.comprobante_bytes,
        tipo:d.comprobante_tipo
      });
    }

    for(const detalle of pedido.detalles){
      const producto = productos.find(
        p=>p.id === detalle.producto_id
      );

      tx.update(refs.get(detalle.producto_id),{
        stock_actual:producto.stock_actual-detalle.cantidad,
        ultimo_pedido_id:target.id
      });

      const mov = f.doc(
        db,'movimientos_stock',
        target.id+'_'+detalle.producto_id
      );

      tx.set(mov,{
        ...M.movimiento(
          detalle.producto_id,
          'salida',
          detalle.cantidad,
          u.id,
          'Pedido '+target.id
        ),
        pedido_id:target.id
      });
    }

    tx.set(target,pedido);

    return {id:target.id,...pedido};
  });
},async transition(id,nuevo,extra={}){
  const actor = await this.current();

  if(!actor){
    throw Error('Sesion no valida.');
  }

  const f = sdk.fire;
  const db = services.db;
  const target = f.doc(db,'pedidos',M.identificador(id));

  return f.runTransaction(db,async tx=>{
    const snap = await tx.get(target);

    if(!snap.exists()){
      throw Error('Pedido no encontrado.');
    }

    const pedido = {id:snap.id,...snap.data()};
    let repartidor = null;

    if(nuevo === 'en_camino' && extra.repartidor_id){
      const ref = f.doc(
        db,'usuarios',
        M.identificador(extra.repartidor_id)
      );

      const r = await tx.get(ref);

      if(r.exists()){
        repartidor = {id:r.id,...r.data()};
      }
    }

    const cambios = new M.Pedido(pedido).cambiarEstado(
      nuevo,actor,{...extra,repartidor}
    );

    const devoluciones = [];

    if(nuevo === 'cancelado'){
      for(const d of pedido.detalles){
        const ref = f.doc(db,'productos',d.producto_id);
        const prod = await tx.get(ref);

        if(!prod.exists()){
          throw Error('Producto no encontrado.');
        }

        devoluciones.push({
          ref,
          detalle:d,
          stock:prod.data().stock_actual
        });
      }
    }

    for(const item of devoluciones){
      tx.update(item.ref,{
        stock_actual:item.stock+item.detalle.cantidad
      });

      const mov = f.doc(
        db,'movimientos_stock',
        'cancelacion_'+id+'_'+item.detalle.producto_id
      );

      tx.set(mov,M.movimiento(
        item.detalle.producto_id,
        'entrada',
        item.detalle.cantidad,
        actor.id,
        'Cancelacion '+id
      ));
    }

    tx.update(target,cambios);

    return {...pedido,...cambios};
  });
},async eta(id,minutos){
  const actor = await this.current();

  if(!actor){
    throw Error('Sesion no valida.');
  }

  const f = sdk.fire;
  const db = services.db;
  const target = f.doc(db,'pedidos',M.identificador(id));

  return f.runTransaction(db,async tx=>{
    const snap = await tx.get(target);

    if(!snap.exists()){
      throw Error('Pedido no encontrado.');
    }

    const pedido = {id:snap.id,...snap.data()};
    const cambios = new M.Pedido(pedido).estimar(
      minutos,actor
    );

    tx.update(target,cambios);

    return {...pedido,...cambios};
  });
},async createUser(d){
  const actor = await this.current();

  if(!actor || actor.rol !== 'administrador'){
    throw Error('Acceso no autorizado.');
  }

  if(!['cliente','administrador','repartidor'].includes(d.rol)){
    throw Error('Rol no valido.');
  }

  const nombre = String(d.nombre || '').trim();
  const apellido = String(d.apellido || '').trim();
  const correo = String(d.correo || '').trim().toLowerCase();
  const password = String(d.password || d.clave || '');

  if(!nombre || nombre.length > 60 ||
     !apellido || apellido.length > 60){
    throw Error('Nombre o apellido no valido.');
  }

  if(!/^[^@]+@uleam[.]edu[.]ec$/.test(correo)){
    throw Error('Utiliza un correo institucional.');
  }

  if(password.length < 8 || password.length > 128){
    throw Error('La clave debe tener entre 8 y 128 caracteres.');
  }

  const config = window.AGRO_CONFIG;
  const secondary = sdk.app.initializeApp(
    config.firebaseConfig,
    'usuarios-' + Date.now()
  );

  let cuenta = null;

  try{
    const auth2 = sdk.auth.getAuth(secondary);

    if(config.emulator){
      sdk.auth.connectAuthEmulator(
        auth2,'http://127.0.0.1:9099'
      );
    }

    await sdk.auth.setPersistence(
      auth2,sdk.auth.inMemoryPersistence
    );

    const cred = await sdk.auth.createUserWithEmailAndPassword(
      auth2,correo,password
    );

    cuenta = cred.user;

    const perfil = {
      nombre,
      apellido,
      correo,
      rol:d.rol,
      activo:true,
      created_at:new Date().toISOString()
    };

    await sdk.fire.setDoc(
      sdk.fire.doc(services.db,'usuarios',cuenta.uid),
      perfil
    );

    return {id:cuenta.uid,...perfil};

  }catch(e){
    if(cuenta){
      try{
        await sdk.auth.deleteUser(cuenta);
      }catch(error){
        console.error('No se pudo revertir la cuenta:',error);
      }
    }

    throw e;

  }finally{
    await sdk.app.deleteApp(secondary);
  }
},async toggleUser(id,activo){
    const u = await this.current();
    if(!u || u.rol !== 'administrador' || u.id === id){
      throw Error('Acceso no autorizado.');
    }
    if(typeof activo !== 'boolean'){
      throw Error('Estado invalido.');
    }
    await sdk.fire.updateDoc(
      sdk.fire.doc(services.db,'usuarios',M.identificador(id)),
      {activo}
    );
    return {ok:true};
  },async initial(){
  const actor = await this.current();

  if(!actor || actor.rol !== 'administrador'){
    throw Error('Acceso no autorizado.');
  }

  const seed = window.Semilla;

  if(!seed){
    throw Error('Datos iniciales no disponibles.');
  }

  const f = sdk.fire;
  const db = services.db;
  let creados = 0;

  const grupos = [
    ['categorias',seed.categorias],
    ['zonas_delivery',seed.zonas],
    ['productos',seed.productos]
  ];

  for(const [coleccion,registros] of grupos){
    for(const registro of registros){

      const {id,...datos} = registro;
      const ref = f.doc(db,coleccion,id);

      const creado = await f.runTransaction(db,async tx=>{
        const snap = await tx.get(ref);

        if(snap.exists()){
          return false;
        }

        tx.set(ref,datos);

        if(coleccion === 'productos' && datos.stock_actual > 0){
          const mov = f.doc(
            f.collection(db,'movimientos_stock')
          );

          tx.set(mov,M.movimiento(
            id,
            'entrada',
            datos.stock_actual,
            actor.id,
            'Inventario inicial'
          ));
        }

        return true;
      });

      if(creado){
        creados++;
      }
    }
  }

  return {ok:true,creados};
},
  async image(file,folder){ fileOK(file); const u = await this.current(); if(!u) throw Error('Inicia sesión.'); if(folder === 'productos'){ if(u.rol !== 'administrador'){ throw Error('No tienes permisos.'); } const cfg = window.CLOUDINARY_CONFIG; const form = new FormData(); form.append('file', file); form.append('upload_preset', cfg.uploadPreset); const response = await fetch( `https://api.cloudinary.com/v1_1/${cfg.cloudName}/image/upload`, { method: 'POST', body: form } ); const result = await response.json(); if(!response.ok || !result.secure_url){ throw Error('Error al subir la imagen.'); } return {imagen_url: result.secure_url}; } if(folder !== 'comprobantes' || u.rol !== 'cliente'){
      throw Error('Acceso no autorizado.');
    }
    if(file.size > 500*1024){
      throw Error('El comprobante debe pesar como maximo 500 KB.');
    }
    return {
      comprobante_bytes:sdk.fire.Bytes.fromUint8Array(
        new Uint8Array(await file.arrayBuffer())
      ),
      comprobante_tipo:file.type
    }; },  async proof(p){
    const u = await this.current();
    if(!u || !p || !p.comprobante_path){
      throw Error('Comprobante no disponible.');
    }
    if(u.rol !== 'administrador' &&
       !(u.rol === 'cliente' && p.cliente_id === u.id)){
      throw Error('Sin permiso.');
    }
    const snap = await sdk.fire.getDoc(
      sdk.fire.doc(services.db,'comprobantes',p.id)
    );
    if(!snap.exists()) throw Error('Comprobante no encontrado.');
    const data = snap.data();
    return URL.createObjectURL(new Blob(
      [data.contenido.toUint8Array()],
      {type:data.tipo}
    ));
  },
  watch(c,fn){let disposed=false,unsubscribe;this.current().then(u=>{if(!disposed&&u)unsubscribe=sdk.fire.onSnapshot(this.query(c,u),fn,e=>console.warn(e.message));}).catch(console.warn);return()=>{disposed=true;unsubscribe?.();};}
};
const adapter=AGRO_CONFIG.mode==='firebase'?Firebase:Demo;
window.Datos={modo:AGRO_CONFIG.mode,init:()=>adapter.init(),sesion:()=>adapter.current(),login:(...a)=>adapter.login(...a),registro:d=>adapter.register(d),logout:()=>adapter.logout(),listar:c=>adapter.list(c),listarProductos:()=>adapter.list('productos'),crearPedido:d=>adapter.order(d),cambiarEstadoPedido:(...a)=>adapter.transition(...a),estimarEntrega:(...a)=>adapter.eta(...a),guardar:(...a)=>adapter.save(...a),crearUsuarioDB:d=>adapter.createUser(d),activarUsuario:(...a)=>adapter.toggleUser(...a),cargarDatosIniciales:()=>adapter.initial(),subirImagen:(...a)=>adapter.image(...a),verComprobante:p=>adapter.proof(p),observar:(...a)=>adapter.watch(...a),reiniciar:()=>Demo.reset()};
})();

