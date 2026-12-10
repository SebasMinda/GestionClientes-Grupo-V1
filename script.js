// Modelo: representa un cliente válido.
class Cliente {
    constructor(id, nombre, email, ciudad, edad) {
        this.id = id;
        this.nombre = nombre;
        this.email = email;
        this.ciudad = ciudad;
        this.edad = edad;
    }
}

// Gestiona los datos en memoria y las consultas.
class GestorClientes {
    constructor() {
        this.clientes = [];
        this.errores = [];
    }

    // Lee una línea CSV, incluyendo campos entre comillas y comillas dobles.
    separarCampos(linea) {
        const campos = [];
        let campo = '', entreComillas = false, cerrada = false;
        for (let i = 0; i < linea.length; i++) {
            const c = linea[i];
            if (entreComillas) {
                if (c === '"' && linea[i + 1] === '"') { campo += '"'; i++; }
                else if (c === '"') { entreComillas = false; cerrada = true; }
                else { campo += c; }
            } else if (c === ',') {
                campos.push(campo.trim()); campo = ''; cerrada = false;
            } else if (c === '"' && campo === '' && !cerrada) {
                entreComillas = true;
            } else if (c === '"' || (cerrada && c.trim() !== '')) {
                throw new Error('Formato CSV incorrecto');
            } else { campo += c; }
        }
        if (entreComillas) throw new Error('Comillas sin cerrar');
        campos.push(campo.trim());
        return campos;
    }

    cargarCSV(texto) {
        this.clientes = [];
        this.errores = [];
        const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/);
        const cabecera = this.separarCampos(lineas[0]).map(c => c.toLowerCase());
        const esquema = 'id,nombre,email,ciudad,edad';
        if (cabecera.join(',') !== esquema && cabecera.join(',') !== esquema + ',extra') {
            throw new Error('El encabezado debe ser id,nombre,email,ciudad,edad (extra opcional).');
        }
        const ids = new Set();
        for (let i = 1; i < lineas.length; i++) {
            if (!lineas[i].trim()) continue;
            try {
                const campos = this.separarCampos(lineas[i]);
                const motivo = this.validarRegistro(campos, cabecera.length);
                if (motivo) throw new Error(motivo);
                const [id, nombre, email, ciudad, edad] = campos;
                if (ids.has(Number(id))) throw new Error('ID duplicado');
                const cliente = new Cliente(Number(id), nombre, email, ciudad, Number(edad));
                this.clientes.push(cliente);
                ids.add(cliente.id);
            } catch (error) {
                this.errores.push(`Línea ${i + 1}: ${error.message}`);
            }
        }
    }

    validarRegistro(campos, cantidad) {
        if (campos.length !== cantidad) return 'Cantidad de campos incorrecta';
        const [id, nombre, email, ciudad, edad, extra] = campos;
        if (!/^\d+$/.test(id) || !Number.isSafeInteger(Number(id)) || Number(id) <= 0) return 'ID inválido';
        if (!nombre) return 'Nombre vacío';
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Correo inválido';
        if (!ciudad) return 'Ciudad vacía';
        if (!/^\d+$/.test(edad) || Number(edad) > 120) return 'Edad inválida';
        if (extra) return 'Dato adicional no permitido';
        return '';
    }

    buscarPorId(id) {
        return this.clientes.find(cliente => cliente.id === Number(id)) || null;
    }

    listarPorCiudad(ciudad) {
        return this.clientes.filter(cliente => cliente.ciudad.toLowerCase() === ciudad.trim().toLowerCase());
    }

    ordenarPorEdad(ascendente = true) {
        return [...this.clientes].sort((a, b) => ascendente ? a.edad - b.edad : b.edad - a.edad);
    }

    listarTodos() {
        return this.clientes;
    }
}

// Interfaz: conecta los controles HTML con el gestor.
class Interfaz {
    constructor(gestor) {
        this.gestor = gestor;
        this.edadAscendente = true;
        document.getElementById('archivo').onchange = e => this.cargarArchivo(e.target.files[0]);
        document.getElementById('buscar').onclick = () => this.buscar();
        document.getElementById('filtrar').onclick = () => this.filtrar();
        document.getElementById('ordenar').onclick = () => this.ordenar();
        document.getElementById('todos').onclick = () => this.mostrarClientes(this.gestor.listarTodos());
    }

    async cargarArchivo(archivo) {
        if (!archivo) return;
        const estado = document.getElementById('estado');
        const consultas = document.getElementById('consultas');
        const selector = document.getElementById('archivo');
        consultas.disabled = true;
        this.edadAscendente = true;
        document.getElementById('ordenar').textContent = 'Ordenar por edad ↑';
        selector.disabled = true;
        this.gestor.clientes = [];
        this.gestor.errores = [];
        this.mostrarClientes([]);
        this.mostrarErrores();
        estado.textContent = 'Cargando archivo...';
        try {
            const texto = await archivo.text();
            this.gestor.cargarCSV(texto);
            estado.textContent = `${this.gestor.clientes.length} válidos · ${this.gestor.errores.length} inválidos · ${this.gestor.clientes.length + this.gestor.errores.length} registros procesados`;
            this.mostrarClientes(this.gestor.listarTodos());
            this.mostrarErrores();
            consultas.disabled = false;
        } catch (error) {
            estado.textContent = 'No se pudo cargar el archivo: ' + error.message;
        } finally {
            selector.disabled = false;
        }
    }

    buscar() {
        const id = document.getElementById('id').value;
        const cliente = this.gestor.buscarPorId(id);
        this.mostrarClientes(cliente ? [cliente] : []);
    }

    filtrar() {
        const ciudad = document.getElementById('ciudad').value;
        this.mostrarClientes(this.gestor.listarPorCiudad(ciudad));
    }

    ordenar() {
        this.mostrarClientes(this.gestor.ordenarPorEdad(this.edadAscendente));
        this.edadAscendente = !this.edadAscendente;
        document.getElementById('ordenar').textContent = this.edadAscendente ? 'Ordenar por edad ↑' : 'Ordenar por edad ↓';
    }

    mostrarClientes(clientes) {
        const filas = document.getElementById('filas');
        filas.replaceChildren();
        const fragmento = document.createDocumentFragment();
        for (const cliente of clientes) {
            const fila = document.createElement('tr');
            for (const dato of [cliente.id, cliente.nombre, cliente.email, cliente.ciudad, cliente.edad]) {
                const celda = document.createElement('td');
                celda.textContent = dato;
                fila.appendChild(celda);
            }
            fragmento.appendChild(fila);
        }
        filas.appendChild(fragmento);
        document.getElementById('resultado').textContent = `${clientes.length} clientes${clientes.length ? '' : ' · Sin resultados'}`;
    }

    mostrarErrores() {
        const lista = document.getElementById('errores');
        lista.replaceChildren();
        for (const error of this.gestor.errores) {
            const elemento = document.createElement('li');
            elemento.textContent = error;
            lista.appendChild(elemento);
        }
        document.getElementById('detalle').hidden = this.gestor.errores.length === 0;
    }
}

// Permite ejecutar pruebas de la lógica con Node.js, sin afectar el navegador.
if (typeof module !== 'undefined') module.exports = { Cliente, GestorClientes };
if (typeof document !== 'undefined') new Interfaz(new GestorClientes());
