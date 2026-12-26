package org.fudangpa.helper;

import android.app.job.*;

public final class ElearningSyncJobService extends JobService {
    @Override public boolean onStartJob(JobParameters params){
        new Thread(()->{
            try{
                ElearningSync.syncNow(getApplicationContext(),true);
            }finally{
                jobFinished(params,false);
            }
        }).start();
        return true;
    }
    @Override public boolean onStopJob(JobParameters params){
        return false;
    }
}
