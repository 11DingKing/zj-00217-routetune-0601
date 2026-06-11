import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { Town } from './entities/Town';
import { Village } from './entities/Village';
import { SchoolStage } from './entities/SchoolStage';
import { StudentSource } from './entities/StudentSource';
import { Station } from './entities/Station';
import { Route } from './entities/Route';
import { RouteStation } from './entities/RouteStation';
import { Trip } from './entities/Trip';
import { Proposal } from './entities/Proposal';
import { ApprovalRecord } from './entities/ApprovalRecord';
import { AdjustmentHistory } from './entities/AdjustmentHistory';

export const AppDataSource = new DataSource({
  type: 'sqlite',
  database: './routetune.db',
  synchronize: true,
  logging: false,
  entities: [
    Town,
    Village,
    SchoolStage,
    StudentSource,
    Station,
    Route,
    RouteStation,
    Trip,
    Proposal,
    ApprovalRecord,
    AdjustmentHistory
  ],
  migrations: [],
  subscribers: []
});
