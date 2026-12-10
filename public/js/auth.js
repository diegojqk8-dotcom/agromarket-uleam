/* Protección de navegación; la autorización real se comprueba en backend/reglas. */
(function(){
const M=Modelo;
const rutas={catalogo:['cliente','administrador'],carrito:['cliente'],checkout:['cliente'],'mis-pedidos':['cliente'],'pedido-detalle':['cliente','administrador','repartidor'],'admin/dashboard':['administrador'],'admin/pedidos':['administrador'],'admin/productos':['administrador'],'admin/usuarios':['administrador'],'admin/categorias':['administrador'],'admin/zonas':['administrador'],'repartidor/entregas':['repartidor','administrador']};
function protegerPagina(ruta,usuario){if(['login','registro'].includes(ruta))return usuario?M.Usuario.desde(usuario).inicio():ruta;if(!usuario)return 'login';if(!rutas[ruta]?.includes(usuario.rol))return M.Usuario.desde(usuario).inicio();return ruta;}
window.AuthUI={protegerPagina,TRANSICIONES_VALIDAS:M.TRANSICIONES_VALIDAS,puedeTransicionar:M.puedeTransicionar};
document.addEventListener('keydown',async e=>{if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='a'){e.preventDefault();try{const u=await Datos.sesion();if(u?.rol==='administrador')location.hash='#/admin/dashboard';}catch(err){console.error(err);}}});
})();
