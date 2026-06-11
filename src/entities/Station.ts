import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany } from 'typeorm';
import { Village } from './Village';
import { RouteStation } from './RouteStation';

@Entity()
export class Station {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  code: string;

  @ManyToOne(() => Village, village => village.stations)
  village: Village;

  @Column()
  villageId: number;

  @Column({ type: 'decimal', default: 0 })
  longitude: number;

  @Column({ type: 'decimal', default: 0 })
  latitude: number;

  @Column({ default: true })
  isActive: boolean;

  @Column({ nullable: true })
  capacity: number;

  @Column({ nullable: true })
  currentPassengerCount: number;

  @Column({ nullable: true })
  address: string;

  @Column({ nullable: true })
  remark: string;

  @OneToMany(() => RouteStation, rs => rs.station)
  routeStations: RouteStation[];
}
