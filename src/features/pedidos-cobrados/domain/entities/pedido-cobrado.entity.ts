import { ICarrinho, ITipoPagamento } from '../../../pedidos/domain/entities/pedido.entity';

// Snapshot do pedido cobrado por um pedido de cobrança (spec 001).
// O SACI grava via PUT /pedido-cobrado/:id e o BFF anexa em pedido.pedidoCobrado.
// O id é o codigoExterno do pedido cobrado (= dadosPedidoDeCobranca da cobrança).
export interface IPedidoCobrado {
  id?: string;
  codigoExterno: string;
  codigoCliente: string;
  nomeCliente: string;
  codigoVendedor: string;
  nomeVendedor: string;
  codigoTecnico: string;
  nomeTecnico: string;
  dataRomaneio: string;
  tipoVenda: string;
  prazoPagamento: string;
  observacao: string;
  produtos: ICarrinho[];
  tiposPagamento: ITipoPagamento[];
  atualizadoEm?: Date;
}
