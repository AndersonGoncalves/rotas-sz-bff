import mongoose from 'mongoose';
import { produtoSchema, tipoPagamentoSchema } from './pedido.subschemas';

// Atenção: "pedidoCobrado" NÃO deve ser declarado aqui. Ele é anexado só na
// resposta do GET (spec 001) e, por não existir no schema, o modo strict do
// Mongoose descarta o campo se o app reenviá-lo num PUT/PATCH.
const pedidoSchema = new mongoose.Schema(
  {
    _id: { type: String },
    id: { type: String, default: '' },
    acrescimo: { type: Number, default: 0 },
    assinatura: { type: String, default: '' },
    cliente: { type: mongoose.Schema.Types.Mixed, default: null },
    codigoCliente: { type: String, default: '' },
    codigoExterno: { type: String, default: '' },
    codigoTecnico: { type: String, default: '' },
    codigoVendedor: { type: String, default: '' },
    dadosPedidoDeCobranca: { type: String, default: '' },
    dataRomaneio: { type: String, default: '' },
    dataVisita: { type: String, default: '' },
    desconto: { type: Number, default: 0 },
    distanciaPercorridaMetros: { type: Number, default: null },
    duracaoPercorridaSegundos: { type: Number, default: null },
    enderecoCobranca: { type: String, default: '' },
    fotos: { type: [String], default: [] },
    frete: { type: Number, default: 0 },
    horaInstalacao: { type: String, default: '' },
    horarioFimReal: { type: String, default: null },
    horarioInicioReal: { type: String, default: null },
    horarioPrevistoAtendimento: { type: String, default: null },
    destinoRoteirizacao: { type: String, default: null },
    idCliente: { type: String, default: '' },
    origemRoteirizacao: { type: String, default: null },
    origemDiaRoteirizacao: { type: String, default: null },
    index: { type: Number, default: 0 },
    lancado: { type: Boolean, default: null },
    lancadoComercial: { type: Boolean, default: null },
    lancadoLogistica: { type: Boolean, default: null },
    nomeCliente: { type: String, default: '' },
    nomeTecnico: { type: String, default: '' },
    nomeVendedor: { type: String, default: '' },
    numeroInformadoPeloTecnico: { type: Boolean, default: null },
    observacao: { type: String, default: '' },
    observacaoTecnico: { type: String, default: '' },
    ordemServicoEnviada: { type: Boolean, default: null },
    pedidoTeste: { type: String, default: '0' },
    pendencia: { type: String, default: '' },
    prazoPagamento: { type: String, default: '' },
    produtos: { type: [produtoSchema], default: [] },
    quemAssinou: { type: String, default: '' },
    servicos: { type: [produtoSchema], default: [] },
    situacao: { type: Number, default: 0 },
    situacaoRomaneio: { type: String, default: '' },
    tipoPedido: { type: String, default: '' },
    tipoVenda: { type: String, default: '' },
    tiposPagamento: { type: [tipoPagamentoSchema], default: [] },
    transformadoEmVipzon: { type: Boolean, default: false },
    turno: { type: String, default: '' },
    importado: { type: Boolean, default: false },
    pedidoOrigemId: { type: String, default: null },
  },
  { timestamps: false, versionKey: false },
);

pedidoSchema.index({ codigoTecnico: 1, importado: 1, dataRomaneio: -1 });

export const PedidoModel = mongoose.model('Pedido', pedidoSchema, 'pedido');
