import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Route } from './Route';

export type TripDirection = 'go' | 'return';

@Entity()
export class Trip {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Route, route => route.trips)
  route: Route;

  @Column()
  routeId: number;

  @Column({ type: 'time' })
  departureTime: string;

  @Column({ type: 'time', nullable: true })
  arrivalTime: string;

  @Column({
    type: 'text',
    default: 'go'
  })
  direction: TripDirection;

  @Column({ default: 45 })
  capacity: number;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true })
  vehicleNumber: string;

  @Column({ nullable: true })
  driverName: string;

  @Column({ nullable: true })
  remark: string;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;
}
