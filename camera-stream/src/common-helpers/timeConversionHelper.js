'use strict';
const moment = require("moment-timezone");


    const getCurrentTimeInTimeZone = (timeZone) => {
        return moment.tz(timeZone).format("YYYY-MM-DDTHH:mm:ss.000+0000");
    }
    
    const convertTimeZoneToUTC = (dateTime, timeZone) => {
        return moment.tz(dateTime, timeZone).utc().format("YYYY-MM-DDTHH:mm:ss.000+0000");
    }
    
    const getDayStartTime = (date, timeZone) => {
      // return moment(date).startOf('days').format("YYYY-MM-DDTHH:mm:ss.000+0000");
      return moment.tz(moment(date).format("YYYY-MM-DD"), timeZone).startOf('day').utc().format("YYYY-MM-DDTHH:mm:ss.000+0000");
  }
  
  const getDayEndTime = (date, timeZone) => {
      // return moment(date).endOf('days').format("YYYY-MM-DDTHH:mm:ss.000+0000");
      return moment.tz(moment(date).format("YYYY-MM-DD"), timeZone).endOf('day').utc().format("YYYY-MM-DDTHH:mm:ss.000+0000");
  }
    
    const getUTCDateFormat = (date, timeZone) => {
    
    }
    
    const getLast14DaysList = () => {
    
    }
    
    const getStartOfLogDateTime = (logDate, timeZone) =>{
        return moment.tz(logDate, timeZone).startOf("day").utc().format("YYYY-MM-DDTHH:mm:ssZ");
    }
    
    const getEndOfLogDateTime = (logDate, timeZone) =>{
        return moment.tz(logDate, timeZone).endOf("day").utc().format("YYYY-MM-DDTHH:mm:ssZ");
    }
    
    const getPreviousDayDate = (startLogDateTime,timeZone, days ='7') =>{
        return moment.tz(startLogDateTime,timeZone).utc().subtract(days, 'days').format("YYYY-MM-DDTHH:mm:ss.000+0000");
    }

    const formatDateTime = (payload,timeZone) =>{
        try{
          let [start, end] = payload.split("/")
          let startDateFormatted,endDateFormatted
          let startUtcDate = moment.tz(start,timeZone).toDate();
          let endUtcDate = moment.tz(end,timeZone).toDate();
          startDateFormatted = new Date(startUtcDate)
          endDateFormatted = new Date(endUtcDate)    
          return {
            startDateFormatted, endDateFormatted
          }
        }catch(e){
          console.log("error", e)
        }
      }	


   
    exports.getCurrentTimeInTimeZone = getCurrentTimeInTimeZone;
    exports.convertTimeZoneToUTC = convertTimeZoneToUTC;
    exports.getUTCDateFormat = getUTCDateFormat;
    exports.getLast14DaysList = getLast14DaysList;
    exports.getDayEndTime = getDayEndTime;
    exports.getDayStartTime = getDayStartTime;
    exports.getStartOfLogDateTime = getStartOfLogDateTime;
    exports.getEndOfLogDateTime = getEndOfLogDateTime;
    exports.getPreviousDayDate = getPreviousDayDate;
    exports.formatDateTime = formatDateTime;


