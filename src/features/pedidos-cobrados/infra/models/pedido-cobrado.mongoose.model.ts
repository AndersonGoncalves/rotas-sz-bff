import mongoose from 'mongoose';
import {
  produtoSchema,
  tipoPagamentoSchema,
} from '../../../pedidos/infra/models/pedido.subschemas';

// 90 dias contados do último PUT (spec 001, R3/D10).
export const PEDIDO_COBRADO_TTL_SEGUNDOS = 60 * 60 * 24 * 90; // 7776000

const pedidoCobradoSchema = new mongoose.Schema(
  {
    _id: { type: String }, // codigoExterno do pedido cobrado
    codigoExterno: { type: String, default: '' },
    codigoCliente: { type: String, default: '' },
    nomeCliente: { type: String, default: '' },
    codigoVendedor: { type: String, default: '' },
    nomeVendedor: { type: String, default: '' },
    codigoTecnico: { type: String, default: '' },
    nomeTecnico: { type: String, default: '' },
    dataRomaneio: { type: String, default: '' },
    tipoVenda: { type: String, default: '' },
    prazoPagamento: { type: String, default: '' },
    observacao: { type: String, default: '' },
    produtos: { type: [produtoSchema], default: [] },
    tiposPagamento: { type: [tipoPagamentoSchema], default: [] },
    atualizadoEm: { type: Date, required: true },
  },
  { timestamps: false, versionKey: false },
);

// Índice TTL: o MongoDB apaga o documento 90 dias depois de "atualizadoEm".
// Em produção, se o autoIndex não criar o índice, rodar manualmente:
// db.getCollection("pedido_cobrado").createIndex({ atualizadoEm: 1 }, { expireAfterSeconds: 7776000 })
pedidoCobradoSchema.index(
  { atualizadoEm: 1 },
  { expireAfterSeconds: PEDIDO_COBRADO_TTL_SEGUNDOS },
);

export const PedidoCobradoModel = mongoose.model(
  'PedidoCobrado',
  pedidoCobradoSchema,
  'pedido_cobrado',
);
