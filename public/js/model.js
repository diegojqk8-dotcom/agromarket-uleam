/* Modelo de dominio compartido por la interfaz, la demo y Cloud Functions. */
(function (root, factory) {
  const model = factory();
  if (typeof module === 'object' && module.exports) module.exports = model;
  else root.Modelo = model;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const DOMINIO_ULEAM = '@uleam.edu.ec';
  const ROLES = ['cliente', 'administrador', 'repartidor'];
  const TRANSICIONES_VALIDAS = Object.freeze({
    pendiente: Object.freeze(['confirmado', 'cancelado']),
    confirmado: Object.freeze(['en_preparacion', 'cancelado']),
    en_preparacion: Object.freeze(['en_camino', 'listo_para_retirar']),
    en_camino: Object.freeze(['entregado']),
    listo_para_retirar: Object.freeze(['entregado']),
    entregado: Object.freeze([]), cancelado: Object.freeze([])
  });
  const ESTADOS = { pendiente:'Pendiente', confirmado:'Confirmado', en_preparacion:'En preparación', en_camino:'En camino', listo_para_retirar:'Listo para retirar', entregado:'Entregado', cancelado:'Cancelado' };
  const fail = msg => { throw new Error(msg); };
  function texto(value, label, max=100, required=true) {
    if (typeof value !== 'string') fail(`${label} inválido.`);
    const v=value.trim(); if ((required && !v) || v.length>max) fail(`${label}: máximo ${max} caracteres${required?', obligatorio':''}.`); return v;
  }
  function correo(value) {
    const v=texto(value,'Correo',150).toLowerCase();
    if (!/^[a-z0-9._%+-]+@uleam\.edu\.ec$/.test(v)) fail('Usa un correo @uleam.edu.ec.'); return v;
  }
  function cantidad(value,label='Cantidad',min=1,max=100000) {
    if (!Number.isSafeInteger(value)||value<min||value>max) fail(`${label}: debe ser un entero entre ${min} y ${max}.`); return value;
  }
  function centavos(value,label='Importe') {
    if (typeof value!=='number'||!Number.isFinite(value)||value<0||value>100000||Math.abs(value*100-Math.round(value*100))>0.000001) fail(`${label}: valor inválido (máximo dos decimales).`);
    return Math.round(value*100);
  }
  function identificador(value,label='Identificador') {
    const v=texto(value,label,128); if(!/^[A-Za-z0-9_-]+$/.test(v)) fail(`${label} inválido.`); return v;
  }
  function clave(value){ if(typeof value!=='string'||value.length<8||value.length>128) fail('La contraseña debe tener de 8 a 128 caracteres.'); return value; }
  function ahora(){ return new Date().toISOString(); }
  class Usuario {
    constructor(datos){ Object.assign(this,datos); }
    inicio(){ return 'catalogo'; }
    puede(_accion,_pedido){ return false; }
    get nombreCompleto(){ return `${this.nombre} ${this.apellido||''}`.trim(); }
    static desde(datos){ const Clase={cliente:Cliente,administrador:Administrador,repartidor:Repartidor}[datos.rol]; if(!Clase) fail('Rol inválido.'); return new Clase(datos); }
    static validar(datos){ return {nombre:texto(datos.nombre,'Nombre',60),apellido:texto(datos.apellido,'Apellido',60),correo:correo(datos.correo)}; }
  }
  class Cliente extends Usuario { puede(accion,pedido){ return accion==='comprar'||(accion==='ver'&&pedido?.cliente_id===this.id); } }
  class Administrador extends Usuario { inicio(){return 'catalogo';} puede(accion){return ['gestionar','ver','transicionar','asignar','eta'].includes(accion);} }
  class Repartidor extends Usuario { inicio(){return 'repartidor/entregas';} puede(accion,pedido){return pedido?.repartidor_id===this.id&&['ver','transicionar','eta'].includes(accion);} }
  class Producto {
    constructor(datos){ Object.assign(this,datos); }
    static validar(d){
      const precio=centavos(d.precio,'Precio'); if(precio<=0) fail('El precio debe ser mayor que cero.');
      return {nombre:texto(d.nombre,'Producto',80),descripcion:texto(d.descripcion||'','Descripción',300,false),categoria_id:identificador(d.categoria_id,'Categoría'),precio:precio/100,stock_actual:cantidad(d.stock_actual,'Stock',0),unidad:texto(d.unidad,'Unidad',25),emoji:texto(d.emoji||'🌱','Icono',16),activo:d.activo!==false,imagen_url:d.imagen_url||null};
    }
  }
  class DetallePedido {
    constructor(producto,unidades){
      const p=new Producto(producto); this.producto_id=p.id; this.nombre_producto=p.nombre; this.cantidad=cantidad(unidades,'Cantidad',1,999); this.precio_unitario=centavos(p.precio)/100; this.subtotal=centavos(p.precio)*this.cantidad/100; this.unidad=p.unidad;
      if(p.activo===false||p.stock_actual<this.cantidad) fail(`Stock insuficiente de ${p.nombre}.`);
    }
  }
  class PagoStrategy { preparar(){ fail('Estrategia de pago no implementada.'); } }
  class PagoEfectivo extends PagoStrategy { preparar(){return {forma_pago:'efectivo',comprobante_url:null,comprobante_path:null};} }
  class PagoTransferencia extends PagoStrategy { preparar(d){ if(!d.comprobante_path&&!d.comprobante_url) fail('Sube el comprobante de transferencia.'); return {forma_pago:'transferencia',comprobante_url:d.comprobante_url||null,comprobante_path:d.comprobante_path||null}; } }
  function estrategiaPago(tipo){ const Cls={efectivo:PagoEfectivo,transferencia:PagoTransferencia}[tipo]; if(!Cls) fail('Forma de pago inválida.'); return new Cls(); }
  function puedeTransicionar(actual,nuevo){return (TRANSICIONES_VALIDAS[actual]||[]).includes(nuevo);}
  class Pedido {
    constructor(datos){Object.assign(this,datos);}
    static crear(input,cliente,productos,zona,fecha=ahora()){
      if(!Usuario.desde(cliente).puede('comprar')||cliente.activo===false) fail('Solo un cliente activo puede comprar.');
      if(!Array.isArray(input.items)||input.items.length<1||input.items.length>3) fail('El carrito debe tener entre 1 y 3 productos diferentes.');
      const ids=new Set(); const detalles=input.items.map(item=>{const id=identificador(item.producto_id); if(ids.has(id)) fail('Producto repetido.'); ids.add(id); const p=productos.find(p=>p.id===id); if(!p) fail('Producto no disponible.'); return {...new DetallePedido(p,item.cantidad)};});
      const tipo=input.tipo; if(!['delivery','retiro'].includes(tipo)) fail('Tipo de entrega inválido.');
      let direccion_entrega='Retiro en Agro Market ULEAM', tarifa=0, zona_id=null,bloque=null,piso=null,aula=null,destino=null,telefono=null,direccion_domicilio=null,referencia=null;
      if(tipo==='delivery'){
        if(!zona||zona.activo===false||zona.id!==input.zona_id) fail('Zona de delivery no disponible.');
        zona_id=zona.id; destino=input.destino||'campus';
        if(!['campus','domicilio'].includes(destino)||(zona.tipo||'campus')!==destino) fail('La zona no corresponde al destino seleccionado.');
        if(destino==='domicilio'){
          direccion_domicilio=texto(input.direccion_domicilio,'Dirección',200);
          referencia=texto(input.referencia||'','Referencia',150,false);
          telefono=texto(input.telefono,'Teléfono',25).replace(/[\s().-]/g,'');
          if(!/^\+?[0-9]{7,15}$/.test(telefono)) fail('Ingresa un teléfono válido de 7 a 15 dígitos.');
          direccion_entrega=`${zona.nombre} — ${direccion_domicilio}${referencia?' — Ref.: '+referencia:''}`;
        }else{bloque=zona.nombre; piso=texto(input.piso,'Piso',30); aula=texto(input.aula,'Aula',50); direccion_entrega=`${bloque} — Piso ${piso} — Aula ${aula}`;}
        tarifa=centavos(zona.tarifa,'Tarifa');
      }
      const subtotal=detalles.reduce((sum,d)=>sum+centavos(d.subtotal),0);
      const pago=estrategiaPago(input.forma_pago).preparar(input);
      return {cliente_id:cliente.id,cliente_nombre:Usuario.desde(cliente).nombreCompleto,tipo,estado:'pendiente',subtotal:subtotal/100,tarifa_envio:tarifa/100,total:(subtotal+tarifa)/100,zona_id,bloque,piso,aula,destino,telefono,direccion_domicilio,referencia,direccion_entrega,...pago,repartidor_id:null,repartidor_nombre:null,tiempo_estimado:null,notas:texto(input.notas||'','Notas',300,false),detalles,historial:[{estado_nuevo:'pendiente',fecha,nota:'Pedido creado',usuario_id:cliente.id}],created_at:fecha,updated_at:fecha};
    }
    cambiarEstado(nuevo,actor,extra={},fecha=ahora()){
      const usuario=Usuario.desde(actor);
      if(actor.activo===false||!usuario.puede('transicionar',this)) fail('No tienes permiso para cambiar este pedido.');
      if(!puedeTransicionar(this.estado,nuevo)) fail(`No se puede cambiar de ${ESTADOS[this.estado]} a ${ESTADOS[nuevo]||nuevo}.`);
      if(actor.rol==='repartidor'&&(this.estado!=='en_camino'||nuevo!=='entregado')) fail('El repartidor solo puede confirmar su entrega.');
      if(nuevo==='en_camino'&&(this.tipo!=='delivery'||!extra.repartidor||extra.repartidor.rol!=='repartidor'||extra.repartidor.activo===false)) fail('Asigna un repartidor activo a un delivery.');
      if(nuevo==='listo_para_retirar'&&this.tipo!=='retiro') fail('Este pedido es de delivery.');
      const cambios={estado:nuevo,updated_at:fecha,historial:[...this.historial,{estado_nuevo:nuevo,fecha,nota:texto(extra.nota||'','Nota',300,false),usuario_id:actor.id}]};
      if(nuevo==='en_camino'){cambios.repartidor_id=extra.repartidor.id;cambios.repartidor_nombre=Usuario.desde(extra.repartidor).nombreCompleto;}
      return cambios;
    }
    estimar(minutos,actor,fecha=ahora()){
      if(actor.activo===false||!Usuario.desde(actor).puede('eta',this)||this.estado!=='en_camino') fail('No puedes estimar el tiempo de este pedido.');
      if(![5,10,15,20,30].includes(minutos)) fail('Tiempo estimado inválido.');
      return {tiempo_estimado:minutos,updated_at:fecha};
    }
  }
  function categoria(d){return {nombre:texto(d.nombre,'Categoría',60),emoji:texto(d.emoji||'🌱','Icono',16),activo:d.activo!==false};}
  function zona(d){const tipo=d.tipo||'campus';if(!['campus','domicilio'].includes(tipo))fail('Tipo de zona inválido.');return {nombre:texto(d.nombre,'Zona / bloque',60),tipo,tarifa:centavos(d.tarifa,'Tarifa')/100,activo:d.activo!==false};}
  function movimiento(producto_id,tipo,cantidad,actor,motivo,fecha=ahora()){return {producto_id,tipo,cantidad,motivo,usuario_id:actor,created_at:fecha};}
  return {DOMINIO_ULEAM,ROLES,ESTADOS,TRANSICIONES_VALIDAS,Usuario,Cliente,Administrador,Repartidor,Producto,DetallePedido,Pedido,PagoStrategy,PagoEfectivo,PagoTransferencia,estrategiaPago,puedeTransicionar,texto,correo,cantidad,centavos,identificador,clave,ahora,categoria,zona,movimiento};
});
