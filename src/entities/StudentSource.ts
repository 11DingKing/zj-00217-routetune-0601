import { Entity, PrimaryGeneratedColumn, Column, ManyToOne } from 'typeorm';
import { Village } from './Village';
import { SchoolStage } from './SchoolStage';

@Entity()
export class StudentSource {
  @PrimaryGeneratedColumn()
  id: number;

  @ManyToOne(() => Village, village => village.studentSources)
  village: Village;

  @Column()
  villageId: number;

  @ManyToOne(() => SchoolStage, stage => stage.studentSources)
  schoolStage: SchoolStage;

  @Column()
  schoolStageId: number;

  @Column()
  year: number;

  @Column()
  studentCount: number;

  @Column({ nullable: true })
  boardingCount: number;

  @Column({ type: 'decimal', nullable: true })
  growthRate: number;

  @Column({ nullable: true })
  remark: string;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  createdAt: Date;

  @Column({ type: 'datetime', default: () => 'CURRENT_TIMESTAMP' })
  updatedAt: Date;
}
