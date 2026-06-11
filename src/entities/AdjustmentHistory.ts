import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Route } from './Route';
import { Proposal } from './Proposal';

export type AdjustmentType = 'remove_station' | 'add_station' | 'change_route' | 'change_trips';

@Entity()
export class AdjustmentHistory {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Route, route => route.adjustmentHistories)
  route: Route;

  @Column()
  routeId: number;

  @Column({ nullable: true })
  proposalId: number;

  @Column()
  title: string;

  @Column({
    type: 'text'
  })
  type: AdjustmentType;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'simple-json', nullable: true })
  beforeAdjustment: {
    stations?: { id: number; name: string; sequence: number }[];
    trips?: { id: number; departureTime: string; direction: string }[];
    totalDistance: number;
    oneWayDuration: number;
  };

  @Column({ type: 'simple-json', nullable: true })
  afterAdjustment: {
    stations?: { id: number; name: string; sequence: number }[];
    trips?: { id: number; departureTime: string; direction: string }[];
    totalDistance: number;
    oneWayDuration: number;
  };

  @Column({ type: 'int', default: 0 })
  affectedStudents: number;

  @Column({ type: 'decimal', default: 0 })
  durationChange: number;

  @Column({ type: 'decimal', default: 0 })
  distanceChange: number;

  @Column({ nullable: true })
  operatorName: string;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  adjustedAt: Date;

  @Column({ type: 'text', nullable: true })
  remark: string;
}
