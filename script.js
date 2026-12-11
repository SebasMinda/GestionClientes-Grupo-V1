"use strict";

function separarRegistro(linea, separador) {
  const campos = [];
  let campo = "", estado = "inicio";
  for (let i = 0; i < linea.length; i++) {
    const c = linea[i];
    if (estado === "comillas") {
      if (c === '"') {
        if (linea[i + 1] === '"') { campo += '"'; i++; }
        else estado = "cerrado";
      } else campo += c;
    } else if (c === separador) {
      campos.push(campo.trim());
      campo = "";
      estado = "inicio";
    } else if (estado === "cerrado") {
      if (!/\s/.test(c)) return null;
    } else if (c === '"') {
      if (campo.trim() !== "") return null;
      campo = "";
      estado = "comillas";
    } else {
      campo += c;
      if (!/\s/.test(c)) estado = "texto";
    }
  }
  if (estado === "comillas") return null;
  campos.push(campo.trim());
  return campos;
}

function validarRegistro(campos) {
  if (!campos || campos.length !== 5 || campos.some(c => !c)) return null;
  const [id, nombre, email, ciudad, edad] = campos;
  if (!/^\d+$/.test(id) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  if (!/^\d+$/.test(edad) || !Number.isSafeInteger(Number(edad))) return null;
  return { id, nombre, email, ciudad, edad: Number(edad) };
}

function leerYValidar(texto) {
  const lineas = texto.replace(/^\uFEFF/, "").split(/\r\n|\n|\r/).filter(l => l.trim() !== "");
  if (!lineas.length) throw new Error("El archivo está vacío.");
  const esperado = "id,nombre,email,ciudad,edad";
  const separador = [",", ";"].find(s => {
    const encabezado = separarRegistro(lineas[0], s);
    const nombres = encabezado && encabezado.map(c => c.toLowerCase()).join(",");
    return nombres === esperado || nombres === esperado + ",extra";
  });
  if (!separador) throw new Error("Encabezado incorrecto. Se requiere: " + esperado + " (extra opcional).");
  const columnas = separarRegistro(lineas[0], separador).length;
  const registros = [];
  let invalidos = 0;
  for (const linea of lineas.slice(1)) {
    const campos = separarRegistro(linea, separador);
    // El CSV del aula incluye una columna extra vacía en las filas correctas.
    const cliente = campos && campos.length === columnas &&
      (columnas === 5 || campos[5] === "")
      ? validarRegistro(campos.slice(0, 5)) : null;
    if (cliente) registros.push(cliente);
    else invalidos++;
  }
  return { registros, invalidos };
}

function buscarPorId(registros, id) {
  return registros.find(c => c.id === id) || null;
}

function filtrarPorCiudad(registros, ciudad) {
  return registros.filter(c => c.ciudad.toLocaleLowerCase("es") === ciudad.trim().toLocaleLowerCase("es"));
}

function ordenarPorEdad(registros, ascendente) {
  return [...registros].sort((a, b) => ascendente ? a.edad - b.edad : b.edad - a.edad);
}

function iniciarAplicacion() {
  // Colección de clientes: datos temporales en memoria.
  let clientes = [];
  let ascendente = true;
  let solicitud = 0;
  const $ = id => document.getElementById(id);
  function cargarValidos(registros) {
    clientes = registros;
    return clientes.length;
  }
  function mostrarEstadoCarga(mensaje, clase = "") {
    $("estadoCarga").textContent = mensaje;
    $("estadoCarga").className = clase;
  }
  function mostrarResultado(registros, mensaje = "", error = false) {
    const tabla = $("resultados");
    tabla.replaceChildren();
    const filas = document.createDocumentFragment();
    for (const cliente of registros) {
      const fila = document.createElement("tr");
      for (const campo of ["id", "nombre", "email", "ciudad", "edad"]) {
        const celda = document.createElement("td");
        celda.textContent = cliente[campo];
        fila.appendChild(celda);
      }
      filas.appendChild(fila);
    }
    tabla.appendChild(filas);
    $("cantidad").textContent = registros.length + (registros.length === 1 ? " cliente" : " clientes");
    $("estadoConsulta").textContent = mensaje;
    $("estadoConsulta").className = error ? "error" : "";
  }
  async function seleccionarArchivo(archivo) {
    const actual = ++solicitud;
    cargarValidos([]);
    ascendente = true;
    $("ordenEdad").textContent = "Ordenar por edad ↑";
    $("consultas").disabled = true;
    $("validos").textContent = "0";
    $("invalidos").textContent = "0";
    $("idCliente").value = "";
    $("ciudad").value = "";
    mostrarResultado([]);
    if (!archivo) {
      mostrarEstadoCarga("Seleccione un archivo para comenzar.");
      return;
    }
    mostrarEstadoCarga("Leyendo archivo...");
    try {
      const resultado = leerYValidar(await archivo.text());
      if (actual !== solicitud) return;
      const cantidad = cargarValidos(resultado.registros);
      $("validos").textContent = cantidad;
      $("invalidos").textContent = resultado.invalidos;
      if (!cantidad) {
        mostrarEstadoCarga("No existen registros válidos en el archivo.", "error");
        return;
      }
      $("consultas").disabled = false;
      mostrarEstadoCarga("Archivo cargado correctamente: " + archivo.name, "exito");
      mostrarResultado(clientes);
    } catch (error) {
      if (actual !== solicitud) return;
      mostrarEstadoCarga("No se pudo cargar el archivo. " + (error.message || ""), "error");
    }
  }
  // Gestor de consultas: valida el criterio y ejecuta la operación.
  function ejecutarConsulta(tipo, criterio) {
    if (!clientes.length) return;
    if (tipo === "id") {
      if (!/^\d+$/.test(criterio)) {
        mostrarResultado([], "Ingrese un ID numérico válido.", true);
        return;
      }
      const cliente = buscarPorId(clientes, criterio);
      mostrarResultado(cliente ? [cliente] : [], cliente ? "Cliente encontrado." : "No se encontró un cliente con ese ID.");
    } else if (tipo === "ciudad") {
      if (!criterio) {
        mostrarResultado([], "Ingrese una ciudad.", true);
        return;
      }
      const resultado = filtrarPorCiudad(clientes, criterio);
      mostrarResultado(resultado, resultado.length ? "Clientes de " + criterio + "." : "No existen clientes en esa ciudad.");
    } else if (tipo === "edad") {
      const resultado = ordenarPorEdad(clientes, ascendente);
      mostrarResultado(resultado, ascendente ? "Orden: menor a mayor edad." : "Orden: mayor a menor edad.");
      ascendente = !ascendente;
      $("ordenEdad").textContent = ascendente ? "Ordenar por edad ↑" : "Ordenar por edad ↓";
    } else if (tipo === "todos") {
      ascendente = true;
      $("ordenEdad").textContent = "Ordenar por edad ↑";
      mostrarResultado(clientes, "Mostrando todos los clientes.");
    }
  }
  $("archivo").addEventListener("change", e => seleccionarArchivo(e.target.files[0]));
  $("formId").addEventListener("submit", e => {
    e.preventDefault();
    ejecutarConsulta("id", $("idCliente").value.trim());
  });
  $("formCiudad").addEventListener("submit", e => {
    e.preventDefault();
    ejecutarConsulta("ciudad", $("ciudad").value.trim());
  });
  $("ordenEdad").addEventListener("click", () => ejecutarConsulta("edad"));
  $("verTodos").addEventListener("click", () => ejecutarConsulta("todos"));
}

iniciarAplicacion();
