/**
 * For what is still of the old period while a new one loads: after 300 ms it dims, so it does not pass for
 * the new one. With reduced motion it dims in one step, after the same wait.
 */
export const WAITING_CLASS = 'opacity-60 transition-opacity delay-300 duration-200 ease-tonalli motion-reduce:duration-0';
