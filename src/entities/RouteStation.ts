import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Route } from './Route';
import { Station } from './Station';

@Entity()
export class RouteStation {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Route, route => route.routeStations)
  route: Route;

  @Column()
  routeId: number;

  @ManyToOne(() => Station, station => station.routeStations)
  station: Station;

  @Column()
  stationId: number;

  @Column()
  sequence: number;

  @Column({ type: 'decimal', default: 0 })
  distanceFromStart: number;

  @Column({ type: 'decimal', default: 0 })
  estimatedArrivalTime: number;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true })
  remark: string;
}
