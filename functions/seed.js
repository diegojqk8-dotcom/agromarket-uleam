/* Menú y tarifas de ejemplo para el proyecto académico. */
(function(root,factory){const s=factory();if(typeof module==='object'&&module.exports)module.exports=s;else root.Semilla=s;})(globalThis,function(){
  const categorias=[{id:'desayunos',nombre:'Desayunos',emoji:'☕',activo:true},{id:'almuerzos',nombre:'Almuerzos',emoji:'🍛',activo:true},{id:'meriendas',nombre:'Meriendas',emoji:'🍲',activo:true},{id:'bebidas',nombre:'Bebidas',emoji:'🥤',activo:true}];
  const zonas=[{id:'bloque_a',nombre:'Bloque A',tipo:'campus',tarifa:.50,activo:true},{id:'bloque_b',nombre:'Bloque B',tipo:'campus',tarifa:.75,activo:true},{id:'bloque_c',nombre:'Bloque C',tipo:'campus',tarifa:1,activo:true},{id:'manta',nombre:'Manta',tipo:'domicilio',tarifa:1.50,activo:true},{id:'montecristi',nombre:'Montecristi',tipo:'domicilio',tarifa:2,activo:true},{id:'jaramijo',nombre:'Jaramijó',tipo:'domicilio',tarifa:2.50,activo:true}];
  const productos=[
    ['bolon','Bolón mixto','Bolón de verde con queso y chicharrón, acompañado de huevo y café.','desayunos',2.50,30,'plato','☕'],
    ['tigrillo','Tigrillo con huevo','Verde majado, queso fresco, huevo y café pasado.','desayunos',3,25,'plato','🍳'],
    ['encebollado','Encebollado manabita','Albacora, yuca, cebolla curtida y chifles.','desayunos',3.50,25,'plato','🍲'],
    ['desayuno','Desayuno continental','Tostadas, huevos revueltos, fruta y jugo.','desayunos',3.25,20,'combo','🥞'],
    ['pollo','Almuerzo de pollo guisado','Sopa del día, arroz, pollo guisado, ensalada y jugo.','almuerzos',3.50,40,'combo','🍗'],
    ['pescado','Almuerzo de pescado frito','Sopa, pescado frito, arroz, patacones, ensalada y jugo.','almuerzos',4.50,30,'combo','🐟'],
    ['menestra','Carne asada con menestra','Arroz, menestra de lentejas, carne a la plancha y ensalada.','almuerzos',4,30,'plato','🍛'],
    ['seco','Seco de pollo','Pollo en salsa, arroz amarillo, maduro frito y jugo.','almuerzos',3.75,30,'plato','🍗'],
    ['corviche','Corviche de pescado','Corviche de verde y maní con pescado, curtido y ají aparte.','meriendas',1.75,35,'unidad','🥟'],
    ['empanadas','Empanadas de verde','Dos empanadas de verde rellenas de queso.','meriendas',2,30,'porción','🥟'],
    ['hamburguesa','Hamburguesa casera','Carne, queso, vegetales y papas fritas.','meriendas',3.75,20,'combo','🍔'],
    ['merienda','Merienda de pollo a la plancha','Arroz, menestra, pollo a la plancha y ensalada fresca.','meriendas',3.50,25,'plato','🍽️'],
    ['jugo','Jugo natural','Jugo de fruta de temporada, preparado al momento.','bebidas',1,40,'vaso','🥤'],
    ['cafe','Café pasado','Café negro recién preparado.','bebidas',.75,40,'taza','☕'],
    ['agua','Agua embotellada','Botella personal de agua sin gas.','bebidas',.75,40,'botella','💧']
  ].map(([id,nombre,descripcion,categoria_id,precio,stock_actual,unidad,emoji])=>({id,nombre,descripcion,categoria_id,precio,stock_actual,unidad,emoji,imagen_url:null,activo:true}));
  return {categorias,zonas,productos};
});
