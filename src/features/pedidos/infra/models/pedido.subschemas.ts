import mongoose from 'mongoose';

// Subschemas compartilhados entre a coleção "pedido" e a coleção "pedido_cobrado".
// Qualquer campo de produto ou de pagamento que não estiver declarado aqui é
// descartado silenciosamente pelo Mongoose (ver bug do "devolvido").

export const produtoSchema = new mongoose.Schema(
  {
    id: { type: String, default: '' },
    idProduto: { type: String, default: '' },
    variacaoProdutoId: { type: String, default: '' },
    servicoId: { type: String, default: '' },
    idPedido: { type: String, default: '' },
    codigoPedido: { type: String, default: '' },
    codigoProduto: { type: String, default: '' },
    descricao: { type: String, default: '' },
    quantidade: { type: Number, default: 0 },
    precoUnitario: { type: Number, default: 0 },
    precoMinimo: { type: Number, default: 0 },
    desconto: { type: Number, default: 0 },
    devolvido: { type: Number, default: 0 },
    devolucaoLancada: { type: Boolean, default: null },
    situacaoRomaneio: { type: String, default: '' },
  },
  { _id: false },
);

export const tipoPagamentoSchema = new mongoose.Schema(
  {
    id: { type: String, default: '' },
    descricao: { type: String, default: '' },
    valor: { type: Number, default: 0 },
    quantidade: { type: Number, default: 0 },
  },
  { _id: false },
);
