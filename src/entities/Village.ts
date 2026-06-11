import { Entity, PrimaryGeneratedColumn, Column, ManyToOne, OneToMany } from 'typeorm';
import { Town } from './Town';
import { StudentSource } from './StudentSource';
import { Station } from './Station';

@Entity()
export class Village {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  code: string;

  @ManyToOne(() => Town, town => town.villages)
  town: Town;

  @Column()
  townId: number;

  @Column({ type: 'decimal', default: 0 })
  distanceFromTown: number;

  @OneToMany(() => StudentSource, source => source.village)
  studentSources: StudentSource[];

  @OneToMany(() => Station, station => station.village)
  stations: Station[];
}
