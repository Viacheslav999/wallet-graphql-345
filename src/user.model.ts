import { Field, Int, ObjectType } from '@nestjs/graphql';

@ObjectType()
export class Account {
  @Field(() => Int)
  id!: number;

  @Field()
  currency!: string;

  @Field()
  balance!: string;

  @Field()
  available!: string;
}

@ObjectType()
export class User {
  @Field()
  name!: string;

  @Field(() => [Account])
  accounts!: Account[];
}
