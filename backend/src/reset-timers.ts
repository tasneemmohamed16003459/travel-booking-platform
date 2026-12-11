import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.resolve(process.cwd(), '.env') });
import { UserSchema } from './modules/users/schemas/user.schema';

async function resetTimers() {
  await mongoose.connect(process.env.MONGODB_URI as string);
  const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
  
  // Lock U4 again
  await UserModel.updateOne({ email: 'u4@eval.com' }, { 
    $set: { failedLoginAttempts: 5, lockUntil: new Date(Date.now() + 15 * 60000) } 
  });
  
  console.log('✅ U4 locked for 15 mins. Timers reset.');
  process.exit(0);
}
resetTimers();