// Serve only the locked dependency closure of the libraries used in the book.
export function bookPackages(lock){
  const files=new Set();
  function include(name){
    const item=lock.packages[name];if(files.has(item.file_name))return;
    files.add(item.file_name);item.depends.forEach(include);
  }
  ['numpy','matplotlib','scikit-learn'].forEach(include);return files;
}
