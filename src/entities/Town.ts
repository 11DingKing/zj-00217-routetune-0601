import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { Village } from './Village';
import { Route } from './Route';

@Entity()
export class Town {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column({ nullable: true })
  code: string;

  @OneToMany(() => Village, village => village.town)
  villages: Village[];

  @OneToMany(() => Route, route => route.town)
  routes: Route[];
}
