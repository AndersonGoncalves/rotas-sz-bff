import { IPedidoCobrado } from '../../domain/entities/pedido-cobrado.entity';
import { IPedidoCobradoRepository } from '../../domain/repositories/pedido-cobrado.repository.interface';
import { PedidoCobradoModel } from '../models/pedido-cobrado.mongoose.model';

export class PedidoCobradoMongooseRepository implements IPedidoCobradoRepository {
  private toEntity(doc: any): IPedidoCobrado {
    return {
      id: doc._id.toString(),
      codigoExterno: doc.codigoExterno,
      codigoCliente: doc.codigoCliente,
      nomeCliente: doc.nomeCliente,
      codigoVendedor: doc.codigoVendedor,
      nomeVendedor: doc.nomeVendedor,
      codigoTecnico: doc.codigoTecnico,
      nomeTecnico: doc.nomeTecnico,
      dataRomaneio: doc.dataRomaneio,
      tipoVenda: doc.tipoVenda,
      prazoPagamento: doc.prazoPagamento,
      observacao: doc.observacao,
      produtos: doc.produtos,
      tiposPagamento: doc.tiposPagamento,
      atualizadoEm: doc.atualizadoEm,
    };
  }

  async findById(id: string): Promise<IPedidoCobrado | null> {
    const doc = await PedidoCobradoModel.findById(id);
    return doc ? this.toEntity(doc) : null;
  }

  async findByIds(ids: string[]): Promise<IPedidoCobrado[]> {
    if (ids.length === 0) return [];
    const docs = await PedidoCobradoModel.find({ _id: { $in: ids } });
    return docs.map((d) => this.toEntity(d));
  }

  // PUT — upsert; cada envio renova o "atualizadoEm" e, com ele, o prazo do TTL.
  async upsert(
    id: string,
    data: Omit<IPedidoCobrado, 'id' | 'atualizadoEm'>,
  ): Promise<IPedidoCobrado> {
    const doc = await PedidoCobradoModel.findByIdAndUpdate(
      id,
      { _id: id, ...data, atualizadoEm: new Date() },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );
    return this.toEntity(doc);
  }

  async delete(id: string): Promise<boolean> {
    return (await PedidoCobradoModel.findByIdAndDelete(id)) !== null;
  }
}
