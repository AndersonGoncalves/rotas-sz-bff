import * as restify from 'restify';
import { BadRequestError, NotFoundError } from 'restify-errors';
import { BaseRouter } from '../../../shared/router/base.router';
import { IPedidoCobradoRepository } from '../domain/repositories/pedido-cobrado.repository.interface';

const texto = (v: any): string => (v === null || v === undefined ? '' : String(v));
const numero = (v: any): number => {
  const n = typeof v === 'number' ? v : parseFloat(texto(v).replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

// Snapshot do pedido cobrado (spec 001). Quem grava é o SACI, no "Enviar rota",
// com o mesmo JSON que ele já gera para pedidos (TPedido.ToJSON). Campos que não
// interessam à OS (cliente, assinatura, fotos, produtosOriginal...) são ignorados.
export class PedidosCobradosController extends BaseRouter {
  constructor(private readonly repo: IPedidoCobradoRepository) {
    super();
  }

  applyRoutes(application: restify.Server): void {
    application.get('/pedido-cobrado/:id', async (req, res, next) => {
      try {
        this.render(res, next)(await this.repo.findById(req.params.id));
      } catch (e) {
        return next(e);
      }
    });

    application.put('/pedido-cobrado/:id', async (req, res, next) => {
      try {
        const id = texto(req.params.id).trim();
        if (!id || id === '0') {
          return next(new BadRequestError('Informe o codigoExterno do pedido cobrado na URL'));
        }
        const body = (req.body ?? {}) as Record<string, any>;
        const produtos = Array.isArray(body.produtos) ? body.produtos : [];
        const tiposPagamento = Array.isArray(body.tiposPagamento) ? body.tiposPagamento : [];

        await this.repo.upsert(id, {
          codigoExterno: texto(body.codigoExterno) || id,
          codigoCliente: texto(body.codigoCliente),
          nomeCliente: texto(body.nomeCliente),
          codigoVendedor: texto(body.codigoVendedor),
          nomeVendedor: texto(body.nomeVendedor),
          codigoTecnico: texto(body.codigoTecnico),
          nomeTecnico: texto(body.nomeTecnico),
          dataRomaneio: texto(body.dataRomaneio),
          tipoVenda: texto(body.tipoVenda),
          prazoPagamento: texto(body.prazoPagamento),
          observacao: texto(body.observacao),
          produtos: produtos.map((p: any) => ({
            id: texto(p?.id),
            idProduto: texto(p?.idProduto),
            idPedido: texto(p?.idPedido),
            codigoPedido: texto(p?.codigoPedido),
            codigoProduto: texto(p?.codigoProduto),
            descricao: texto(p?.descricao),
            quantidade: numero(p?.quantidade),
            precoUnitario: numero(p?.precoUnitario),
            precoMinimo: numero(p?.precoMinimo),
            desconto: numero(p?.desconto),
            devolvido: numero(p?.devolvido),
            situacaoRomaneio: texto(p?.situacaoRomaneio),
          })),
          tiposPagamento: tiposPagamento.map((t: any) => ({
            id: texto(t?.id),
            descricao: texto(t?.descricao),
            valor: numero(t?.valor),
            quantidade: numero(t?.quantidade),
          })),
        });
        res.send(200);
        return next();
      } catch (e) {
        return next(e);
      }
    });

    application.del('/pedido-cobrado/:id', async (req, res, next) => {
      try {
        if (!(await this.repo.delete(req.params.id)))
          return next(new NotFoundError('Pedido cobrado não encontrado'));
        res.send(204);
        return next();
      } catch (e) {
        return next(e);
      }
    });
  }
}
