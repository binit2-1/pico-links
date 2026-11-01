const Loader = () => {
  return (
    <div className="flex-col gap-4 w-full flex items-center justify-center">
      <div className="w-20 h-20 border-4 border-transparent text-[#FFD6FF] text-4xl animate-spin flex items-center justify-center border-t-[#FFD6FF] rounded-full">
        <div className="w-16 h-16 border-4 border-transparent text-[#E7C6FF] text-2xl animate-spin flex items-center justify-center border-t-[#E7C6FF] rounded-full" />
      </div>
    </div>
  );
}

export default Loader;
