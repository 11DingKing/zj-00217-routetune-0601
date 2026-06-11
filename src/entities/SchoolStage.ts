import { Entity, PrimaryGeneratedColumn, Column, OneToMany } from 'typeorm';
import { StudentSource } from './StudentSource';

@Entity()
export class SchoolStage {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  name: string;

  @Column()
  code: string;

  @Column()
  description: string;

  @OneToMany(() => StudentSource, source => source.schoolStage)
  studentSources: StudentSource[];
}
