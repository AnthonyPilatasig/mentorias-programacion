// Vocabulario del dominio compartido por varias vistas.

export const CATEGORIAS = [
  { valor: '', etiqueta: 'Todas' },
  { valor: 'fundamentos', etiqueta: 'Fundamentos' },
  { valor: 'java', etiqueta: 'Java y POO' },
  { valor: 'web', etiqueta: 'Web' },
  { valor: 'datos', etiqueta: 'Datos' },
];

export const etiquetaCategoria = (valor) => CATEGORIAS.find((c) => c.valor === valor)?.etiqueta ?? valor;

export const ESTADOS = {
  pendiente: 'Pendiente',
  confirmada: 'Confirmada',
  completada: 'Completada',
  cancelada: 'Cancelada',
};

// Mismas transiciones que ReglasReserva.cs en la API.
const TRANSICIONES = {
  pendiente: [
    { estado: 'confirmada', etiqueta: 'Confirmar' },
    { estado: 'cancelada', etiqueta: 'Cancelar' },
  ],
  confirmada: [
    { estado: 'completada', etiqueta: 'Marcar completada' },
    { estado: 'cancelada', etiqueta: 'Cancelar' },
  ],
  completada: [],
  cancelada: [],
};

/** Acciones permitidas para una reserva según su estado actual. */
export const accionesPara = (estado) => TRANSICIONES[estado] ?? [];
