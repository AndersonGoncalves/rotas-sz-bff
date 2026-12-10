import { IPedidoCobrado } from '../entities/pedido-cobrado.entity';

export interface IPedidoCobradoRepository {
  findById(id: string): Promise<IPedidoCobrado | null>;
  findByIds(ids: string[]): Promise<IPedidoCobrado[]>;
  upsert(id: string, data: Omit<IPedidoCobrado, 'id' | 'atualizadoEm'>): Promise<IPedidoCobrado>;
  delete(id: string): Promise<boolean>;
}
