import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany } from 'typeorm';
import { Town } from './Town';
import { RouteStation } from './RouteStation';
import { Trip } from './Trip';
import { Proposal } from './Proposal';
import { AdjustmentHistory } from './AdjustmentHistory';

@Entity()
export class Route {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  code: string;

  @ManyToOne(() => Town, town => town.routes)
  town: Town;

  @Column()
  townId: number;

  @Column()
  startStation: string;

  @Column()
  endStation: string;

  @Column({ type: 'decimal', default: 0 })
  totalDistance: number;

  @Column({ type: 'decimal', default: 0 })
  oneWayDuration: number;

  @Column({ default: 1 })
  status: number;

  @Column({ nullable: true })
  schoolName: string;

  @Column({ nullable: true })
  remark: string;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt: Date;

  @OneToMany(() => RouteStation, rs => rs.route)
  routeStations: RouteStation[];

  @OneToMany(() => Trip, trip => trip.route)
  trips: Trip[];

  @OneToMany(() => Proposal, proposal => proposal.route)
  proposals: Proposal[];

  @OneToMany(() => AdjustmentHistory, history => history.route)
  adjustmentHistories: AdjustmentHistory[];
}
