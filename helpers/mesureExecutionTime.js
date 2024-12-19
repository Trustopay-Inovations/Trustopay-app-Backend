const measureExecutionTime = async (func, titelOffunction) => {
  const startTime = Date.now();

  await func();

  const endTime = Date.now();

  const executionTime = endTime - startTime;

  console.log(`${titelOffunction} executed in ${executionTime} ms`);

  return executionTime;
};
module.exports = measureExecutionTime;
